// ============================================================
//  DEPOLAMA ADAPTORU
//
//  TASINABILIRLIK: Supabase Storage SDK'si YALNIZCA bu klasorde
//  cagrilir. Uygulama kodu storage.upload() der, altta hangi
//  surucunun oldugunu bilmez.
//
//  STORAGE_DRIVER:
//    "supabase" → su anki kurulum
//    "local"    → Hetzner VDS, sunucu diski
//    "r2"       → Cloudflare R2 (S3 uyumlu)
// ============================================================

export type UploadInput = {
  /** Depolama yolu: "urunler/abc123.jpg" */
  path: string;
  body: Buffer;
  contentType: string;
  /** Gizli mi? Fatura ve veri disa aktarim dosyalari icin. */
  isPrivate?: boolean;
};

export type StorageAdapter = {
  upload(input: UploadInput): Promise<{ url: string }>;
  delete(path: string, isPrivate?: boolean): Promise<void>;
  /**
   * Gizli dosya icin sureli imzali adres uretir.
   * MADDE 15.1 — veri disa aktarim dosyalari boyle sunulur.
   */
  signedUrl(path: string, expiresInSeconds: number): Promise<string>;
};

const PUBLIC_BUCKET = process.env.STORAGE_PUBLIC_BUCKET ?? "public-media";
const PRIVATE_BUCKET = process.env.STORAGE_PRIVATE_BUCKET ?? "private-files";

let adapterPromise: Promise<StorageAdapter> | null = null;

export async function getStorage(): Promise<StorageAdapter> {
  if (adapterPromise) return adapterPromise;

  const driver =
    process.env.STORAGE_DRIVER ??
    (process.env.NEXT_PUBLIC_SUPABASE_URL ? "supabase" : "local");

  adapterPromise = (async (): Promise<StorageAdapter> => {
    if (driver === "supabase") {
      const { createSupabaseStorage } = await import("./supabase");
      return createSupabaseStorage(PUBLIC_BUCKET, PRIVATE_BUCKET);
    }

    if (driver === "local") {
      const { createLocalStorage } = await import("./local");
      return createLocalStorage();
    }

    // R2 surucusu VDS gecisinde eklenecek.
    throw new Error(`Bilinmeyen STORAGE_DRIVER: ${driver}`);
  })();

  return adapterPromise;
}

export * from "./validate";

// verifySignedPath ve readPrivateFile: yalnizca "local" surucude
// anlamli, ama route handler (apps/web/app/api/dosya) surucuden
// bagimsiz olarak imzayi dogrulayip dosyayi servis edebilsin diye
// burada disa aciliyor. Supabase surucusunde bu route hic
// tetiklenmez — signedUrl() zaten Supabase'in kendi adresini doner.
export { verifySignedPath, readPrivateFile } from "./local";