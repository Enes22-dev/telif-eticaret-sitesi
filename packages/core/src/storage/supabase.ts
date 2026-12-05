import type { StorageAdapter, UploadInput } from "./index";

// ============================================================
//  SUPABASE STORAGE SURUCUSU
//
//  Supabase SDK'si YALNIZCA burada import edilir. Hetzner'e
//  gecerken bu dosya devre disi kalir, digerleri degismez.
// ============================================================

/**
 * Supabase istemcisi.
 *
 * SERVICE (secret) anahtar kullaniliyor: yukleme ve silme
 * sunucu tarafi islemlerdir ve RLS'i bypass etmeleri gerekir.
 * Bu anahtar ASLA client'a gitmez (MADDE 1.11) — bu dosya
 * yalnizca server action ve route handler'lardan cagrilir.
 */
async function getClient() {
  const { createClient } = await import("@supabase/supabase-js");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    // Eksik alanlari TEK TEK sayiyoruz.
    //
    // "Yapilandirma eksik" demek, yoneticiyi .env dosyasinda
    // hangi satirin bos oldugunu aramaya birakir. Bu mesaj
    // sunucu loguna duser (kullaniciya degil) ve dogrudan
    // duzeltilecek anahtari soyler.
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !key && "SUPABASE_SECRET_KEY (veya SUPABASE_SERVICE_ROLE_KEY)",
    ].filter(Boolean);

    throw new Error(
      `Supabase Storage yapilandirmasi eksik: ${missing.join(", ")}. ` +
        "Supabase panelinde Settings > API bolumunden alinir. " +
        "Gelistirme icin sunucu diskini kullanmak isterseniz " +
        'STORAGE_DRIVER="local" yapin.',
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createSupabaseStorage(
  publicBucket: string,
  privateBucket: string,
): StorageAdapter {
  return {
    async upload(input: UploadInput) {
      const client = await getClient();
      const bucket = input.isPrivate ? privateBucket : publicBucket;

      const { error } = await client.storage
        .from(bucket)
        .upload(input.path, input.body, {
          contentType: input.contentType,
          // upsert=false: ayni yola ikinci kez yazilamaz.
          // Dosya adlari zaten rastgele; bu ek bir guvence.
          upsert: false,
          cacheControl: "31536000", // 1 yil — ad rastgele oldugu icin guvenli
        });

      if (error) {
        // MADDE 5.3 — Saglayici hatasi anahtar veya ic yol
        // bilgisi tasiyabilir; yalnizca mesaji loglanir.
        console.error("[storage:supabase] Yukleme hatasi:", error.message);
        throw new Error("Dosya yuklenemedi.");
      }

      if (input.isPrivate) {
        // Gizli dosyanin kalici adresi YOKTUR; her erisimde
        // sureli imzali adres uretilir.
        return { url: input.path };
      }

      const { data } = client.storage.from(bucket).getPublicUrl(input.path);
      return { url: data.publicUrl };
    },

    async delete(path: string, isPrivate = false) {
      const client = await getClient();
      const bucket = isPrivate ? privateBucket : publicBucket;

      const { error } = await client.storage.from(bucket).remove([path]);

      if (error) {
        console.error("[storage:supabase] Silme hatasi:", error.message);
        throw new Error("Dosya silinemedi.");
      }
    },

    async signedUrl(path: string, expiresInSeconds: number) {
      const client = await getClient();

      const { data, error } = await client.storage
        .from(privateBucket)
        .createSignedUrl(path, expiresInSeconds);

      if (error || !data) {
        console.error("[storage:supabase] Imzali adres hatasi:", error?.message);
        throw new Error("Baglanti olusturulamadi.");
      }

      return data.signedUrl;
    },
  };
}