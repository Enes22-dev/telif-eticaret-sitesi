// ============================================================
//  SITE ICI GORELI YOL DOGRULAMASI — OWASP A01 (acik yonlendirme)
//
//  Tek kaynak: giris sonrasi donus adresi, panelden girilen
//  buton/slayt/popup baglantilari, yasal metin baglantilari,
//  medya adresleri ve dil onekleyici HEPSI bunu kullanir.
//
//  Tarayicinin "baska siteye" yorumladigi bicimler:
//    //evil.com        protokol-goreli URL
//    /\evil.com        ters egik cizgi "/" gibi okunur (WHATWG URL)
//    /\/evil.com, /\\evil.com
//    "/ /evil" gibi bosluk/sekme/satir sonu hileleri — tarayici
//    kontrol karakterlerini ATAR, geriye "//evil" kalabilir.
//  Yuzde-kodlu "/%2F%2Fevil" veya "/%5Cevil" bicimleri de
//  reddedilir: bir ara katman (proxy, CDN) cozup yeniden
//  yazarsa ayni saldiri dogar.
// ============================================================

const MAX_PATH_LENGTH = 2048;

export function isSafeRelativePath(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > MAX_PATH_LENGTH) return false;
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//")) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\\\s\u0000-\u001f\u007f]/.test(value)) return false;
  // Ilk segmentte kodlanmis "/" veya "\" — "/%2F..." / "/%5C..."
  if (/^\/%(2f|5c)/i.test(value)) return false;
  return true;
}
