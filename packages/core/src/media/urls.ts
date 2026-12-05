import { isSafeRelativePath } from "../security/safe-path";
// ============================================================
//  MEDYA ADRESI GUVENLIGI — Dokuman §33
//
//  Urun ve kategori formlarindaki "Gorsel URL" alani serbest
//  metin kabul eder. Serbest birakilirsa:
//
//    - https://evil.example/hack.jpg  → sayfamizda ucuncu taraf
//      icerigi; referrer sizmasi, izleme pikseli, icerik degisimi
//    - http://10.0.0.5/...            → ic aga istek (SSRF)
//    - javascript:...                 → XSS
//
//  Bu yuzden YALNIZCA kendi depolama alanimiz kabul edilir.
//
//  Izinli host listesi UC KAYNAKTAN birlesir:
//    1. ALLOWED_MEDIA_HOSTS  (virgulle ayrilmis, elle eklenen)
//    2. NEXT_PUBLIC_SUPABASE_URL host'u  (supabase surucusu)
//    3. NEXT_PUBLIC_MEDIA_URL host'u     (kendi CDN alan adi)
//
//  2 ve 3 OTOMATIK eklenir. Aksi halde panelin kendi
//  yukledigi gorselin adresi kendi dogrulamasindan gecemezdi.
// ============================================================

/** Bir adresten host'u guvenle cikarir; gecersizse null. */
function hostOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Izin verilen medya host'lari.
 *
 * Her cagrida yeniden hesaplanir — onbellege alinmaz.
 * Liste kucuk ve hesap ucuz; buna karsilik onbellek,
 * ortam degiskeni degistiginde eski listeyi tutar ve
 * "neden hala reddediyor" sorununa yol acar.
 */
export function getAllowedMediaHosts(): string[] {
  const hosts = new Set<string>();

  for (const raw of (process.env.ALLOWED_MEDIA_HOSTS ?? "").split(",")) {
    const host = raw.trim().toLowerCase();
    // Elle girilen deger tam adres de olabilir; ikisini de kabul et.
    if (host) hosts.add(hostOf(host) ?? host);
  }

  const supabase = hostOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (supabase) hosts.add(supabase);

  const media = hostOf(process.env.NEXT_PUBLIC_MEDIA_URL);
  if (media) hosts.add(media);

  return [...hosts];
}

/**
 * Adresin kendi medya alanimiza ait olup olmadigini soyler.
 *
 * Kabul edilenler:
 *   - "/uploads/..."  goreli yol → her zaman kendi sunucumuz
 *   - "https://<izinli-host>/..."
 *
 * Reddedilenler: http, protokolsuz "//host/x", javascript:,
 * data:, izinli olmayan her host.
 */
export function isOwnMediaUrl(value: string): boolean {
  if (!value) return true; // bos = "gorsel yok", gecerli

  // Goreli yol. "//evil.com" protokol-goreli adrestir ve
  // TARAYICIDA harici host'a gider — bu yuzden ayrica elenir.
  if (value.startsWith("/")) return isSafeRelativePath(value);

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  // ----------------------------------------------------------
  //  Yalnizca https. http, data:, javascript:, blob: reddedilir.
  //
  //  TEK ISTISNA: gelistirmede localhost.
  //
  //  Yerel calisirken depolama adresi http://localhost:3000/...
  //  olur; TLS yoktur. Bu istisna olmadan gelistiricinin kendi
  //  makinesinde yukledigi hicbir gorsel forma girilemezdi.
  //
  //  Uretimde ASLA gecerli degil: NODE_ENV kontrolu ve host
  //  kontrolu birlikte istenir. "localhost" adi da yeterli
  //  degil; ortam da gelistirme olmali.
  // ----------------------------------------------------------
  const isLocalDev =
    process.env.NODE_ENV !== "production" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1");

  if (url.protocol !== "https:" && !(isLocalDev && url.protocol === "http:")) {
    return false;
  }

  // Kimlik bilgisi gomulu adres ("https://user:pass@host/")
  // mesru bir gorsel adresinde bulunmaz; kafa karistirma
  // saldirilarinda kullanilir.
  if (url.username || url.password) return false;

  return getAllowedMediaHosts().includes(url.hostname.toLowerCase());
}
