"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import sharp from "sharp";
import {
  requireAdmin,
  getStorage,
  validateImage,
  validateVideo,
  generateSafeFilename,
  buildStoragePath,
  MAX_MEDIA_BYTES,
  MAX_VIDEO_BYTES,
  mediaListSchema,
  checkRateLimit,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  type MediaListInput,
} from "@telif-eticaret/core";

// ============================================================
//  MEDYA KUTUPHANESI — SERVER ACTION'LAR
//
//  ARAYUZ SOZLESMESI
//    uploadMediaAction(_, fd)   name="file"
//    deleteMediaAction(fd)      name="id"
//    listMedia({ page?, perPage?, q? })
//    findMediaUsage(mediaId)
//
//  AKIS — GORSEL (dokuman 49):
//    dosya → 2 MB kontrolu → magic-byte kontrolu → SHA-256
//          → WebP donusumu → rastgele ad → depolama → DB → URL
//
//  AKIS — VIDEO (tanitim penceresi icin eklendi):
//    dosya → 10 MB kontrolu → magic-byte kontrolu (mp4/webm)
//          → SHA-256 → rastgele ad → depolama (YENIDEN
//          KODLAMA YOK — ffmpeg sunucuda yok) → DB → URL
//
//  Her adim bir oncekinin ciktisiyla calisir; herhangi biri
//  basarisiz olursa sonraki adima GECILMEZ.
// ============================================================

const GENERIC_ERROR = "İşlem tamamlanamadı. Lütfen tekrar deneyin.";

/** Depolama klasoru. Tarihe gore boluyoruz: tek klasorde on binlerce dosya birikmesin. */
const MEDIA_FOLDER = "medya";

/**
 * WebP kalitesi.
 *
 * 82: gozle ayirt edilmesi cok zor, dosya boyutu tipik olarak
 * kaynagin %20-35'i. Dokuman "kalite gereksiz sekilde
 * dusurulmemeli" diyor — 60-70 bandi urun fotografinda
 * gorunur bozulma yapar, o yuzden inilmiyor.
 */
const WEBP_QUALITY = 82;

/**
 * Uzun kenar tavani.
 *
 * Dokuman "boyutlar mumkun oldugunca korunmali" diyor, bu
 * yuzden yeniden boyutlandirma yalnizca bu tavanin USTUNDE
 * devreye girer. 4000px, en buyuk vitrin ekranindan bile
 * genis; bunun otesi web icin olu agirliktir.
 */
const MAX_DIMENSION = 4000;

/**
 * Cozulmus goruntu icin piksel tavani.
 *
 * ONEMLI: dosya boyutu tek basina yeterli koruma DEGILDIR.
 * Birkac yuz KB'lik bir PNG, 50.000 x 50.000 piksele
 * acilacak sekilde hazirlanabilir ("decompression bomb");
 * cozuldugunde gigabaytlarca bellek ister ve sunucuyu
 * dusurur. sharp'in kendi tavani var, biz daha da
 * daraltiyoruz.
 */
const MAX_PIXELS = 50_000_000; // 50 MP

export type MediaUploadState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | {
      status: "success";
      message: string;
      url: string;
      /** Ayni dosya zaten kutuphanedeyse true; yeni kayit acilmadi. */
      duplicate: boolean;
    };

export type ActionResult = { ok: boolean; message: string };

function bytesToText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

// ============================================================
//  YUKLEME
// ============================================================

export async function uploadMediaAction(
  _prev: MediaUploadState,
  formData: FormData,
): Promise<MediaUploadState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Her yukleme sunucuda yeniden kodlama yapar. Ele gecmis
  // bir oturum veya bozuk bir dongu CPU'yu tuketmeden once
  // bu tavana carpsin.
  const limit = await checkRateLimit("mediaUpload", admin.user.id);
  if (!limit.success) {
    return {
      status: "error",
      message: "Çok fazla yükleme yapıldı. Birkaç dakika sonra tekrar deneyin.",
    };
  }

  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Lütfen bir dosya seçin." };
  }

  // Ilk elek: bildirilen boyut. Guvenilir degil ama ucuz —
  // 500 MB'lik bir dosyayi bellege almadan reddediyoruz.
  // Asil kontrol asagida, buffer uzunlugunda.
  //
  // Beyan edilen tur "video/" ile basliyorsa video tavanina
  // gore elenir (daha yuksek); aksi halde gorsel tavanina
  // gore. Beyan taklit edilebilir — bu yalnizca ERKEN GERI
  // BILDIRIM icindir, asil karari asagidaki magic-byte
  // kontrolu verir.
  const declaredIsVideo = file.type.startsWith("video/");
  const earlyMax = declaredIsVideo ? MAX_VIDEO_BYTES : MAX_MEDIA_BYTES;

  if (file.size > earlyMax) {
    return {
      status: "error",
      message: declaredIsVideo
        ? `Video boyutu ${MAX_VIDEO_BYTES / 1024 / 1024} MB'dan büyük olamaz. (${bytesToText(file.size)})`
        : `Dosya boyutu ${MAX_MEDIA_BYTES / 1024 / 1024} MB'dan büyük olamaz. (${bytesToText(file.size)})`,
    };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());

    // ASIL KONTROL: icerigin gercekten ne oldugunu ilk
    // baytlardan dogrula. Uzantiya ve Content-Type basligina
    // GUVENILMEZ; ikisi de saniyeler icinde taklit edilir.
    //
    // Once gorsel olarak denenir (kutuphanenin asil amaci).
    // Basarisiz olursa video olarak denenir — tanitim
    // penceresi (popup) icin video da kabul edilir.
    const validation = validateImage(
      buffer,
      file.type || undefined,
      MAX_MEDIA_BYTES,
    );

    if (!validation.ok) {
      const videoValidation = validateVideo(buffer, MAX_VIDEO_BYTES);

      if (videoValidation.ok) {
        return uploadVideo({
          buffer,
          validation: videoValidation,
          file,
          admin,
          ip,
          userAgent,
        });
      }

      // Reddedilen yukleme loglanir: birisi sistematik olarak
      // farkli dosya turleri deniyorsa bu bir saldiri isaretidir.
      await logAuditEvent({
        actorId: admin.user.id,
        action: "MEDIA_UPLOAD_REJECTED",
        entityType: "Media",
        entityId: "-",
        newValue: { reason: validation.message, size: buffer.length },
        ipAddress: ip,
        userAgent,
      });
      return {
        status: "error",
        message: "Desteklenmeyen dosya türü. JPEG, PNG, WebP, AVIF, GIF görsel veya MP4/WebM video yükleyin.",
      };
    }

    // ------------------------------------------------------
    //  DUPLICATE KONTROLU — dokuman 40
    //
    //  Ozet ICERIKTEN alinir, dosya adindan degil. Ayni
    //  gorsel "urun.png" ve "urun-kopya.png" adlariyla
    //  gelse de ayni ozeti verir.
    // ------------------------------------------------------
    const sha256 = createHash("sha256").update(buffer).digest("hex");

    const existing = await prisma.media.findUnique({
      where: { sha256 },
      select: { publicUrl: true, originalName: true },
    });

    if (existing) {
      return {
        status: "success",
        duplicate: true,
        url: existing.publicUrl,
        message: `Bu görsel zaten kütüphanede: ${existing.originalName}`,
      };
    }

    // ------------------------------------------------------
    //  WEBP DONUSUMU — dokuman 16
    //
    //  Yeniden kodlamanin ikinci bir faydasi guvenliktir:
    //  cikti dosyasi sharp tarafindan sifirdan yazilir.
    //  Kaynaga gomulmus EXIF, renk profili ya da ek yuk
    //  (polyglot dosyalar) cikti dosyasina TASINMAZ.
    // ------------------------------------------------------
    const pipeline = sharp(buffer, {
      limitInputPixels: MAX_PIXELS,
      // Animasyonlu GIF'in tum kareleri okunmaz: tek kare
      // yeterli ve bellek kullanimi ongorulebilir kalir.
      animated: false,
    });

    const meta = await pipeline.metadata();

    const needsResize =
      (meta.width ?? 0) > MAX_DIMENSION || (meta.height ?? 0) > MAX_DIMENSION;

    const webp = await pipeline
      .rotate() // EXIF yonlendirmesini piksellere uygula, sonra at
      .resize(
        needsResize
          ? {
              width: MAX_DIMENSION,
              height: MAX_DIMENSION,
              fit: "inside",
              // Kucuk gorseli BUYUTME: bulaniklastirir,
              // dosyayi buyutur, hicbir sey kazandirmaz.
              withoutEnlargement: true,
            }
          : undefined,
      )
      .webp({ quality: WEBP_QUALITY })
      .toBuffer({ resolveWithObject: true });

    // ------------------------------------------------------
    //  GUVENLI DOSYA ADI — dokuman 19
    //
    //  Kullanicinin verdigi ad TAMAMEN ATILIR. Sebepleri:
    //    ../../../config.php   → path traversal
    //    resim.jpg\0.php       → null byte ile uzanti gizleme
    //    sagdan-sola isareti   → uzanti gizleme
    //    ayni ad               → mevcut dosyanin uzerine yazma
    //
    //  Uretilen ad rastgeledir; adres tahmini de engellenir.
    // ------------------------------------------------------
    const storedName = generateSafeFilename("webp");
    const storagePath = buildStoragePath(MEDIA_FOLDER, storedName);

    // ------------------------------------------------------
    //  DEPOLAMAYA YAZ
    //
    //  Bu adimin hatasi AYRI yakalaniyor. Disaridaki genel
    //  catch "Görsel işlenemedi, dosya bozuk olabilir" diyor;
    //  oysa buradaki hatalarin dosyayla ilgisi yoktur:
    //  yapilandirma eksik, klasor izni yok, disk dolu.
    //  Yoneticiyi saatlerce saglam bir dosyayi degistirmeye
    //  ugrastirmamak icin ayirdik.
    // ------------------------------------------------------
    let url: string;
    try {
      const storage = await getStorage();
      const uploaded = await storage.upload({
        path: storagePath,
        body: webp.data,
        contentType: "image/webp",
        isPrivate: false,
      });
      url = uploaded.url;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "bilinmeyen hata";

      // Tam sebep SUNUCU LOGUNA duser (yol ve anahtar adlari
      // icerebilir), kullaniciya kisa ve yonlendirici bir
      // mesaj gider.
      console.error("[media:upload] Depolama hatasi:", reason);

      await logAuditEvent({
        actorId: admin.user.id,
        action: "MEDIA_UPLOAD_FAILED",
        entityType: "Media",
        entityId: "-",
        newValue: { stage: "storage", reason },
        ipAddress: ip,
        userAgent,
      });

      return {
        status: "error",
        message:
          "Dosya sunucuya kaydedilemedi. Depolama ayarlarını kontrol edin " +
          "(sunucuda: npm run check:storage).",
      };
    }

    // Kullanicinin dosya adi yalnizca GOSTERIM ve ARAMA icin
    // saklanir; hicbir yerde dosya yolu olarak kullanilmaz.
    //
    // Yine de BEYAZ LISTE ile suzuyoruz. Kara liste ("su
    // karakterleri at") yazmak kolay ama eksik kalir: kontrol
    // karakterleri, sagdan-sola isaretleri ve yol ayiricilari
    // tek tek sayilmak zorunda kalinir ve biri unutulur.
    // Beyaz listede unutulan karakter zararsizca DUSER.
    const originalName =
      file.name
        .normalize("NFC")
        .replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .slice(0, 200) || "gorsel";

    const created = await prisma.media.create({
      data: {
        originalName,
        storedName,
        storagePath,
        publicUrl: url,
        mimeType: "image/webp",
        format: "webp",
        originalSize: buffer.length,
        optimizedSize: webp.data.length,
        width: webp.info.width,
        height: webp.info.height,
        sha256,
        uploadedById: admin.user.id,
      },
      select: { id: true, publicUrl: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "MEDIA_UPLOADED",
      entityType: "Media",
      entityId: created.id,
      newValue: {
        path: storagePath,
        originalType: validation.type,
        originalSize: buffer.length,
        optimizedSize: webp.data.length,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/medya");

    const saved = buffer.length - webp.data.length;
    const savedPct = Math.round((saved / buffer.length) * 100);

    return {
      status: "success",
      duplicate: false,
      url: created.publicUrl,
      message:
        saved > 0
          ? `Yüklendi — ${bytesToText(buffer.length)} → ${bytesToText(webp.data.length)} (%${savedPct} küçüldü)`
          : `Yüklendi — ${bytesToText(webp.data.length)}`,
    };
  } catch (error) {
    // Buraya YALNIZCA goruntu isleme ve veritabani hatalari
    // duser; depolama hatalari yukarida ayrica yakalaniyor.
    //
    // MADDE 21 — ic hata detayi kullaniciya gitmez: sharp
    // hatalari dosya yolu ve bellek adresi icerebilir.
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    console.error("[media:upload] Hata:", reason);

    return {
      status: "error",
      message: "Görsel işlenemedi. Dosya bozuk veya desteklenmeyen bir biçimde olabilir.",
    };
  }
}

// ============================================================
//  VIDEO YUKLEME — yalnizca tanitim penceresi (popup) icin
//
//  uploadMediaAction icindeki gorsel dogrulamasi basarisiz
//  olup video dogrulamasi basarili oldugunda buraya dusulur.
//  Ayni kutuphaneye (Media tablosu) kaydedilir; tek fark
//  YENIDEN KODLAMA yapilmamasidir (bkz. validate.ts VIDEO notu).
// ============================================================

async function uploadVideo(input: {
  buffer: Buffer;
  validation: { ok: true; type: string; extension: string };
  file: File;
  admin: Awaited<ReturnType<typeof requireAdmin>>;
  ip: string | null;
  userAgent: string | null;
}): Promise<MediaUploadState> {
  const { buffer, validation, file, admin, ip, userAgent } = input;

  try {
    // DUPLICATE KONTROLU — gorsellerle ayni mantik.
    const sha256 = createHash("sha256").update(buffer).digest("hex");

    const existing = await prisma.media.findUnique({
      where: { sha256 },
      select: { publicUrl: true, originalName: true },
    });

    if (existing) {
      return {
        status: "success",
        duplicate: true,
        url: existing.publicUrl,
        message: `Bu video zaten kütüphanede: ${existing.originalName}`,
      };
    }

    const storedName = generateSafeFilename(validation.extension);
    const storagePath = buildStoragePath(MEDIA_FOLDER, storedName);

    let url: string;
    try {
      const storage = await getStorage();
      const uploaded = await storage.upload({
        path: storagePath,
        body: buffer,
        contentType: validation.type,
        isPrivate: false,
      });
      url = uploaded.url;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "bilinmeyen hata";
      console.error("[media:upload-video] Depolama hatasi:", reason);

      await logAuditEvent({
        actorId: admin.user.id,
        action: "MEDIA_UPLOAD_FAILED",
        entityType: "Media",
        entityId: "-",
        newValue: { stage: "storage", reason, kind: "video" },
        ipAddress: ip,
        userAgent,
      });

      return {
        status: "error",
        message:
          "Video sunucuya kaydedilemedi. Depolama ayarlarını kontrol edin " +
          "(sunucuda: npm run check:storage).",
      };
    }

    const originalName =
      file.name
        .normalize("NFC")
        .replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .slice(0, 200) || "video";

    const created = await prisma.media.create({
      data: {
        originalName,
        storedName,
        storagePath,
        publicUrl: url,
        mimeType: validation.type,
        format: validation.extension,
        // Yeniden kodlama yok: orijinal ve "optimize edilmis"
        // boyut aynidir. Alan adi gorsellerle ortak oldugu icin
        // boyle dolduruluyor.
        originalSize: buffer.length,
        optimizedSize: buffer.length,
        width: null,
        height: null,
        sha256,
        uploadedById: admin.user.id,
      },
      select: { id: true, publicUrl: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "MEDIA_UPLOADED",
      entityType: "Media",
      entityId: created.id,
      newValue: {
        path: storagePath,
        originalType: validation.type,
        originalSize: buffer.length,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/medya");

    return {
      status: "success",
      duplicate: false,
      url: created.publicUrl,
      message: `Yüklendi — ${bytesToText(buffer.length)} (sıkıştırılmadı)`,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    console.error("[media:upload-video] Hata:", reason);

    return {
      status: "error",
      message: "Video işlenemedi. Dosya bozuk veya desteklenmeyen bir biçimde olabilir.",
    };
  }
}

// ============================================================
//  KULLANIM KONTROLU — dokuman 23
//
//  Bir gorsel silinmeden once nerede kullanildigi bulunur.
//  Kullanimda olan gorsel silinirse urun sayfasinda kirik
//  resim kalir ve bunu fark etmek gunler surer.
// ============================================================

export type MediaUsage = {
  /** Toplam kullanim sayisi. 0 ise silmek guvenli. */
  total: number;
  /** Kullanan yerlerin okunabilir listesi — kullaniciya gosterilir. */
  places: string[];
  /**
   * Engelleyen urunlerden en az biri ARSIVLENMIS (deletedAt dolu).
   *
   * Bu urunler Urunler sayfasinda VARSAYILAN OLARAK gorunmez
   * ("Arşivlenenler dahil" kutusu isaretlenmeden listelenmezler).
   * Isaretlemeden bu urunu ariyan bir yonetici "boyle bir urun
   * yok" sanip gorseli asla silemez — kullanan urun GORUNMEZ ama
   * hala engelliyor. Bu bayrak arayuze bir cikis yolu gostermek
   * icin var.
   */
  hasArchivedProduct: boolean;
};

async function usageOf(publicUrl: string): Promise<MediaUsage> {
  // Gorsel URL'si bes ayri yerde referans edilebiliyor.
  // Hepsi ayni anda sorgulanir; sirali beklemeye gerek yok.
  const [productImages, categories, collections, slides, popups] =
    await Promise.all([
      prisma.productImage.findMany({
        where: { url: publicUrl },
        select: { product: { select: { name: true, deletedAt: true } } },
        take: 20,
      }),
      prisma.category.findMany({
        where: { imageUrl: publicUrl, deletedAt: null },
        select: { name: true },
        take: 20,
      }),
      prisma.collection.findMany({
        where: {
          deletedAt: null,
          OR: [{ imageUrl: publicUrl }, { cardImageUrl: publicUrl }],
        },
        select: { name: true },
        take: 20,
      }),
      prisma.collectionSlide.findMany({
        where: { imageUrl: publicUrl },
        select: { title: true },
        take: 20,
      }),
      prisma.popup.findMany({
        where: { mediaUrl: publicUrl },
        select: { title: true },
        take: 20,
      }),
    ]);

  const places = [
    ...productImages.map(
      (i) =>
        `Ürün: ${i.product.name}${i.product.deletedAt ? " (arşivlenmiş)" : ""}`,
    ),
    ...categories.map((c) => `Kategori: ${c.name}`),
    ...collections.map((c) => `Sayfa: ${c.name}`),
    ...slides.map((s) => `Slayt: ${s.title}`),
    ...popups.map((p) => `Tanıtım penceresi: ${p.title}`),
  ];

  const hasArchivedProduct = productImages.some((i) => i.product.deletedAt);

  return { total: places.length, places, hasArchivedProduct };
}

/** Silme onayindan ONCE cagrilir; kullaniciya uyari metnini uretir. */
export async function findMediaUsage(mediaId: string): Promise<MediaUsage> {
  await requireAdmin();

  if (!mediaId || mediaId.length > 40)
    return { total: 0, places: [], hasArchivedProduct: false };

  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    select: { publicUrl: true },
  });

  if (!media) return { total: 0, places: [], hasArchivedProduct: false };

  return usageOf(media.publicUrl);
}

// ============================================================
//  SILME
// ============================================================

export async function deleteMediaAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const media = await prisma.media.findUnique({
      where: { id },
      select: {
        id: true,
        originalName: true,
        publicUrl: true,
        storagePath: true,
      },
    });

    if (!media) return { ok: false, message: "Görsel bulunamadı." };

    // ------------------------------------------------------
    //  KULLANIMDAKI GORSEL SILINEMEZ.
    //
    //  Dokuman iki secenek sunuyor: "yine de sil" ya da
    //  tamamen engelle. Engellemeyi sectik cunku "yine de sil"
    //  urun sayfasinda SESSIZCE kirik resim birakir — hata
    //  hicbir yerde gorunmez, aylar sonra musteri fark eder.
    //  Once urundeki gorseli degistirmek zorunlu.
    // ------------------------------------------------------
    const usage = await usageOf(media.publicUrl);

    if (usage.total > 0) {
      const list = usage.places.slice(0, 3).join(", ");
      const more = usage.total > 3 ? ` ve ${usage.total - 3} yerde daha` : "";
      const archivedHint = usage.hasArchivedProduct
        ? " Arşivlenmiş bir ürün, Ürünler sayfasında 'Arşivlenenler dahil' kutusu işaretlenmeden listelenmez."
        : "";
      return {
        ok: false,
        message: `Bu görsel kullanımda (${list}${more}). Önce oralardaki görseli değiştirin.${archivedHint}`,
      };
    }

    // Sira onemli: once DEPOLAMADAN sil, sonra DB kaydini.
    //
    // Ters sirada olsaydi ve depolama silme hata verseydi,
    // DB kaydi gitmis ama dosya diskte kalmis olurdu —
    // artik hicbir yerden ulasilamayan, silinemeyen bir
    // dosya. Bu sirada ise en kotu ihtimalle dosya silinir
    // ve DB kaydi kalir; kayit panelde gorunur ve tekrar
    // silinebilir.
    const storage = await getStorage();
    await storage.delete(media.storagePath, false);

    await prisma.media.delete({ where: { id } });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "MEDIA_DELETED",
      entityType: "Media",
      entityId: id,
      oldValue: { path: media.storagePath, name: media.originalName },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/medya");
    return { ok: true, message: "Görsel silindi." };
  } catch (error) {
    console.error("[media:delete] Hata:", error);
    return { ok: false, message: "Görsel silinemedi." };
  }
}

// ============================================================
//  LISTELEME — dokuman 24 / 25
// ============================================================

export async function listMedia(input: MediaListInput = {}) {
  await requireAdmin();

  // Gecersiz parametrede varsayilana duseriz; URL'den gelen
  // bozuk bir deger sayfayi kirmamali.
  const parsed = mediaListSchema.safeParse(input);
  const f = parsed.success ? parsed.data : mediaListSchema.parse({});

  const where = f.q
    ? { originalName: { contains: f.q, mode: "insensitive" as const } }
    : {};

  const [items, total] = await Promise.all([
    prisma.media.findMany({
      where,
      select: {
        id: true,
        originalName: true,
        publicUrl: true,
        mimeType: true,
        width: true,
        height: true,
        originalSize: true,
        optimizedSize: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * f.perPage,
      take: f.perPage,
    }),
    prisma.media.count({ where }),
  ]);

  return {
    items,
    total,
    page: f.page,
    perPage: f.perPage,
    pageCount: Math.max(1, Math.ceil(total / f.perPage)),
  };
}
