import { randomBytes } from "node:crypto";

// ============================================================
//  MADDE 10 (Demircioglu) — Dosya yukleme guvenligi
//
//  Uzantiya ASLA guvenilmez. "resim.jpg" adli bir dosya
//  aslinda PHP kodu, HTML (XSS icin) veya zararli yazilim
//  olabilir. Icerigin GERCEKTEN ne oldugunu dosyanin ilk
//  baytlarindan (magic bytes) dogruluyoruz.
// ============================================================

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * MEDYA KUTUPHANESI YUKLEME SINIRI — 2 MB.
 *
 * Neden urun gorselinden (MAX_IMAGE_BYTES) daha dusuk:
 * medya kutuphanesine yuklenen her dosya sunucuda WebP'ye
 * cevrilir ve kalici olarak saklanir. 2 MB'lik bir JPEG
 * zaten 4000px genisliginde bir foto demektir; daha buyugu
 * web icin gereksiz, bandwidth ve depolama israfidir.
 *
 * Bu sinir HEM tarayicida (erken geri bildirim) HEM sunucuda
 * (asil kontrol) uygulanir. Tarayici kontrolu atlatilabilir;
 * sunucu kontrolu atlatilamaz.
 */
export const MAX_MEDIA_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Izin verilen turler.
 *
 * SVG BILINCLI OLARAK YOK: SVG bir XML belgesidir ve
 * <script> etiketi tasiyabilir. Tarayicida acildiginda
 * kod calistirir — depolanmis XSS acigi demektir.
 * Vektor gerekiyorsa PNG'ye donusturulmus hali kullanilir.
 */
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

const EXTENSION_BY_TYPE: Record<AllowedImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

/**
 * Dosyanin ilk baytlarindan gercek turunu tespit eder.
 *
 * Client'in gonderdigi Content-Type basligi ve dosya uzantisi
 * TAMAMEN gormezden gelinir; ikisi de kolayca taklit edilir.
 */
function detectImageType(buffer: Buffer): AllowedImageType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" ... "WEBP"
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  // GIF: "GIF87a" veya "GIF89a"
  //
  // GIF kabul ediliyor cunku medya kutuphanesine giren her
  // dosya sunucuda WebP'ye YENIDEN KODLANIR. Yeniden kodlama
  // orijinal bayt dizisini tamamen atar; dosyaya gomulmus
  // olabilecek herhangi bir yuk (polyglot dosyalar) cikti
  // dosyasina tasinmaz.
  if (
    buffer.toString("ascii", 0, 6) === "GIF87a" ||
    buffer.toString("ascii", 0, 6) === "GIF89a"
  ) {
    return "image/gif";
  }

  // AVIF: ftyp kutusu icinde "avif" markasi
  if (
    buffer.toString("ascii", 4, 8) === "ftyp" &&
    buffer.toString("ascii", 8, 12).startsWith("avif")
  ) {
    return "image/avif";
  }

  return null;
}

export type ValidationResult =
  | { ok: true; type: AllowedImageType; extension: string }
  | { ok: false; message: string };

/**
 * Yuklenen dosyayi dogrular.
 *
 * Sirasi onemli: once ucuz kontroller (boyut), sonra pahali
 * olanlar (icerik okuma). Boylece 500 MB'lik bir dosya
 * bellege alinmadan reddedilir.
 */
export function validateImage(
  buffer: Buffer,
  _declaredType?: string,
  maxBytes: number = MAX_IMAGE_BYTES,
): ValidationResult {
  if (buffer.length === 0) {
    return { ok: false, message: "Dosya bos." };
  }

  if (buffer.length > maxBytes) {
    return {
      ok: false,
      message: `Dosya boyutu ${maxBytes / 1024 / 1024} MB'dan buyuk olamaz.`,
    };
  }

  const actualType = detectImageType(buffer);

  if (!actualType) {
    return {
      ok: false,
      message: "Desteklenmeyen dosya turu. JPEG, PNG, WebP veya AVIF yukleyin.",
    };
  }

  // Content-Type istemcinin beyanidir; dosya adi gibi taklit edilebilir.
  // Karari magic byte verir. Uyusmazlik tek basina reddetme sebebi
  // degildir: indirilen bir WebP dosyasi `.png` adiyla gelebilir veya
  // Windows PNG icin `image/x-png` bildirebilir. Yukleme akisi her
  // basarili resmi sharp ile sifirdan WebP'ye kodladigi icin beyan
  // edilen tur, calistirilabilir ya da riskli veri olarak saklanmaz.

  return {
    ok: true,
    type: actualType,
    extension: EXTENSION_BY_TYPE[actualType],
  };
}

// ============================================================
//  VIDEO — yalnizca TANITIM PENCERESI (popup) icin
//
//  Sharp gorseli sifirdan yeniden kodlayarak (WebP) gomulu
//  yuku (polyglot dosya) atiyor. Video icin ayni sey ffmpeg
//  gerektirir; sunucuda kurulu degil ve bu tek ozellik icin
//  eklemek orantisiz karmasiklik. Bu yuzden:
//
//    - Video YENIDEN KODLANMAZ, oldugu gibi saklanir.
//    - Bunun yerine ilk baytlardan GERCEK konteyner turu
//      dogrulanir (magic bytes) — uzanti ve Content-Type'a
//      guvenilmez, tipki gorsellerde oldugu gibi.
//    - Boyut siniri KUCUK: 10 MB. Bu bir tanitim penceresi
//      klibi — 5-10 saniyelik, sessiz, kucuk bir kutuda.
//      Iyi kodlanmis boyle bir klip 2-5 MB'dir. Sinir dusuk
//      tutulur ki yonetici yanlislikla agir bir video yukleyip
//      ziyaretciyi ilk karede bekletmesin. (Video zaten
//      tarayici tarafindan parca parca akitilir — indirilmez.)
// ============================================================

export const MAX_VIDEO_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm"] as const;

export type AllowedVideoType = (typeof ALLOWED_VIDEO_TYPES)[number];

const VIDEO_EXTENSION_BY_TYPE: Record<AllowedVideoType, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
};

/** Video konteynerini ilk baytlardan tespit eder. */
function detectVideoType(buffer: Buffer): AllowedVideoType | null {
  if (buffer.length < 12) return null;

  // WebM / Matroska: EBML basligi 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return "video/webm";
  }

  // MP4: offset 4-8'de "ftyp" kutusu. Ayni kutu yapisini AVIF
  // de kullanir; marka "avif"/"avis" ise bu bir gorseldir,
  // video olarak kabul edilmez (o dosya validateImage'a gider).
  if (buffer.toString("ascii", 4, 8) === "ftyp") {
    const brand = buffer.toString("ascii", 8, 12).trim().toLowerCase();
    if (brand === "avif" || brand === "avis") return null;
    return "video/mp4";
  }

  return null;
}

export type VideoValidationResult =
  | { ok: true; type: AllowedVideoType; extension: string }
  | { ok: false; message: string };

/** Yuklenen video dosyasini dogrular. Sirasi validateImage ile aynidir. */
export function validateVideo(
  buffer: Buffer,
  maxBytes: number = MAX_VIDEO_BYTES,
): VideoValidationResult {
  if (buffer.length === 0) {
    return { ok: false, message: "Dosya bos." };
  }

  if (buffer.length > maxBytes) {
    return {
      ok: false,
      message: `Video boyutu ${maxBytes / 1024 / 1024} MB'dan buyuk olamaz.`,
    };
  }

  const actualType = detectVideoType(buffer);

  if (!actualType) {
    return {
      ok: false,
      message: "Desteklenmeyen video turu. MP4 veya WebM yukleyin.",
    };
  }

  return {
    ok: true,
    type: actualType,
    extension: VIDEO_EXTENSION_BY_TYPE[actualType],
  };
}

/**
 * Guvenli dosya adi uretir.
 *
 * Kullanicinin verdigi ad TAMAMEN ATILIR. Sebepleri:
 *   - Path traversal: "../../.env" gibi adlar
 *   - Null byte: "resim.jpg\0.php"
 *   - Unicode hilesi: sagdan-sola isaretiyle uzanti gizleme
 *   - Uzerine yazma: ayni adla mevcut dosyayi ezme
 *
 * Uretilen ad: <zaman>-<16 rastgele karakter>.<uzanti>
 * Rastgelelik ayni zamanda adres tahminini de engeller.
 */
export function generateSafeFilename(extension: string): string {
  const stamp = Date.now().toString(36);
  const random = randomBytes(8).toString("hex");
  return `${stamp}-${random}.${extension}`;
}

/**
 * Depolama yolunu olusturur ve dogrular.
 *
 * Klasor adi da kontrol edilir: cagiran taraf bir sekilde
 * kullanici girdisi gecirirse bile yol disari cikamaz.
 */
export function buildStoragePath(folder: string, filename: string): string {
  const safeFolder = folder.replace(/[^a-z0-9/-]/gi, "").replace(/\.\./g, "");

  if (!safeFolder || safeFolder.startsWith("/")) {
    throw new Error("Gecersiz klasor adi.");
  }

  return `${safeFolder}/${filename}`;
}
