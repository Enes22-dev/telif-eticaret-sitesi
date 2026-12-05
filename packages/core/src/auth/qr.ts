import QRCode from "qrcode";

// ============================================================
//  QR KOD URETIMI — MADDE 11
//
//  NEDEN KENDIMIZ URETIYORUZ:
//
//  Harici bir QR servisi (api.qrserver.com gibi) kullanmak
//  TOTP secret'ini o servise GONDERMEK demektir. Secret,
//  QR icerigi olarak adres satirinda gecer; servis onu
//  loglayabilir, saklayabilir veya sizdirabilir.
//
//  Secret ele geciren biri kullanicinin 2FA kodlarini
//  uretebilir — ikinci faktor tamamen anlamsizlasir.
//
//  Uretim SUNUCUDA yapilir ve data URI olarak doner:
//  hicbir yere ag istegi gitmez.
// ============================================================

/**
 * TOTP kurulum adresini QR koda cevirir.
 *
 * Donen deger bir data URI'dir: "data:image/png;base64,..."
 * Dogrudan <img src={...} /> icine konulabilir.
 *
 * Hata durumunda null doner — QR gosterilemezse kullanici
 * kurulum anahtarini elle girebilir, akis kirilmaz.
 */
export async function generateQrDataUrl(uri: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(uri, {
      // Orta seviye hata duzeltme: kod biraz buyur ama
      // ekran parlamasi veya kismi kapanmada okunabilir kalir.
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
      color: {
        // Siyah/beyaz birakiliyor. Marka renkleriyle
        // boyamak kontrasti dusurur ve bazi tarayicilar
        // kodu okuyamaz.
        dark: "#000000",
        light: "#ffffff",
      },
    });
  } catch (error) {
    // MADDE 5.3 — Hata nesnesi URI'yi (yani SECRET'i)
    // icerebilir; yalnizca sabit bir mesaj loglaniyor.
    console.error("[qr] QR kod uretilemedi.");
    return null;
  }
}