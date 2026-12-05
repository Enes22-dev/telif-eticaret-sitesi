import { writeFile, unlink, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createHmac } from "node:crypto";
import type { StorageAdapter, UploadInput } from "./index";

// ============================================================
//  YEREL DISK SURUCUSU — VDS icin
//
//  Yuklenen dosyalar sunucu diskine yazilir.
//
//  KLASOR REPO DISINDA OLMALI. Sunucuya "git pull" ile
//  guncelleme cekiliyor; dosyalar repo icinde olsaydi her
//  deploy'da catisir, "git clean" ile silinir ve repo
//  surekli sisserdi.
//
//    STORAGE_PUBLIC_DIR   → /var/www/telif-eticaret/media    (gorseller)
//    STORAGE_PRIVATE_DIR  → /var/telif-eticaret/private      (fatura vb.)
//
//  Public klasor iki yoldan servis edilebilir:
//    1. nginx "location /media { alias ...; }"  — hizli, tercih edilen
//    2. apps/web/app/media/[...path]/route.ts   — nginx yokken calisir
//
//  Private klasor web kokunun DISINDA tutulur ve yalnizca
//  uygulama uzerinden, sureli imzali adresle sunulur.
// ============================================================

function publicDir(): string {
  return process.env.STORAGE_PUBLIC_DIR ?? "/var/www/telif-eticaret/media";
}

function privateDir(): string {
  // Web kokunun DISINDA. Nginx bu klasoru servis etmemeli;
  // aksi halde fatura ve kisisel veri dosyalari adresi
  // bilen herkese acik olur.
  return process.env.STORAGE_PRIVATE_DIR ?? "/var/telif-eticaret/private";
}

function publicBaseUrl(): string {
  return process.env.NEXT_PUBLIC_MEDIA_URL ?? "/media";
}

/**
 * Yolun hedef klasorun ICINDE kaldigini dogrular.
 *
 * MADDE 27 — Path traversal. buildStoragePath zaten
 * temizlik yapiyor, ama son yazma anindan hemen once
 * bir kez daha kontrol ediyoruz: dosya sistemine yazma
 * geri alinamaz bir islemdir.
 */
function resolveSafe(baseDir: string, relativePath: string): string {
  const target = path.resolve(baseDir, relativePath);
  const base = path.resolve(baseDir);

  if (!target.startsWith(base + path.sep)) {
    throw new Error("Gecersiz dosya yolu.");
  }

  return target;
}

export function createLocalStorage(): StorageAdapter {
  return {
    async upload(input: UploadInput) {
      const baseDir = input.isPrivate ? privateDir() : publicDir();
      const target = resolveSafe(baseDir, input.path);

      try {
        await mkdir(path.dirname(target), { recursive: true });
      } catch (error) {
        // Klasor olusturulamiyorsa sorun neredeyse her zaman
        // izinlerdedir. Genel "yuklenemedi" mesaji yerine
        // yolu soyluyoruz: log'a bakan kisi tek komutla duzeltsin.
        const reason = error instanceof Error ? error.message : "bilinmeyen";
        throw new Error(
          `Yukleme klasoru olusturulamadi (${path.dirname(target)}): ${reason}. ` +
            "Sunucuda klasorun var oldugundan ve uygulamayi calistiran " +
            "kullanicinin yazma izni bulundugundan emin olun.",
        );
      }

      // mode 0o644: sahibi yazar, digerleri okur.
      // CALISTIRMA IZNI YOK — yuklenen dosya hicbir kosulda
      // calistirilabilir olmamali.
      //
      // flag "wx": dosya varsa HATA verir, uzerine YAZMAZ.
      // Adlar rastgele uretildigi icin bu durum pratikte
      // olusmaz; olusursa da sessizce veri kaybetmek yerine
      // gurultu cikarmasi dogrusudur.
      await writeFile(target, input.body, { mode: 0o644, flag: "wx" });

      if (input.isPrivate) {
        return { url: input.path };
      }

      return { url: `${publicBaseUrl()}/${input.path}` };
    },

    async delete(filePath: string, isPrivate = false) {
      const baseDir = isPrivate ? privateDir() : publicDir();
      const target = resolveSafe(baseDir, filePath);

      try {
        await unlink(target);
      } catch (error) {
        // Dosya zaten yoksa hata sayilmaz.
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "ENOENT"
        ) {
          return;
        }
        throw error;
      }
    },

    /**
     * Imzali adres uretir.
     *
     * Supabase'in aksine burada imzalamayi kendimiz yapiyoruz:
     * yol + son kullanma zamani HMAC ile imzalanir. Uygulama
     * icindeki bir route handler imzayi dogrulayip dosyayi
     * servis eder.
     *
     * Imza olmadan yalnizca yolu bilen herkes dosyayi indirebilirdi.
     */
    async signedUrl(filePath: string, expiresInSeconds: number) {
      const secret = process.env.SESSION_SECRET;
      if (!secret) throw new Error("SESSION_SECRET tanimli degil.");

      const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;

      const signature = createHmac("sha256", secret)
        .update(`${filePath}:${expires}`)
        .digest("hex");

      const params = new URLSearchParams({
        p: filePath,
        e: String(expires),
        s: signature,
      });

      return `/api/dosya?${params.toString()}`;
    },
  };
}

/**
 * Gizli dosyayi diskten okur — imzali adresi servis eden
 * route handler (apps/web/app/api/dosya) tarafindan cagrilir.
 *
 * resolveSafe burada da calisiyor: imza dogrulansa bile
 * okunan yol private klasorun DISINA cikamaz.
 */
export async function readPrivateFile(filePath: string): Promise<Buffer> {
  const target = resolveSafe(privateDir(), filePath);
  return readFile(target);
}

/**
 * Imzali adresi dogrular. Route handler tarafindan cagrilir.
 *
 * Sabit sureli karsilastirma gerekmez: imza dogru degilse
 * saldirgan zaten dogru imzayi uretemez ve HMAC ciktisi
 * tahmin edilemez. Yine de zaman kontrolu once yapilir.
 */
export function verifySignedPath(
  filePath: string,
  expires: string,
  signature: string,
): boolean {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;

  const expiresNum = Number(expires);
  if (!Number.isFinite(expiresNum)) return false;
  if (expiresNum < Math.floor(Date.now() / 1000)) return false;

  const expected = createHmac("sha256", secret)
    .update(`${filePath}:${expiresNum}`)
    .digest("hex");

  return expected === signature;
}