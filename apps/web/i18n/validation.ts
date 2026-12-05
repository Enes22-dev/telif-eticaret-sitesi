import type { Dictionary } from "./dictionaries/tr";

// ============================================================
//  DOGRULAMA MESAJLARI
//
//  Zod semalari @telif-eticaret/core'da ve mesajlari Turkce (yonetim
//  paneli de ayni semalari kullaniyor). Semalari dile bagli
//  hale getirmek yerine, bilinen mesajlar burada sozluge
//  eslenir. Turkce dahil HER dilde sozluk metni kullanilir —
//  core mesajlari ASCII yazilmis ("Gecerli"), sozluktekiler
//  dogru Turkce karakterli.
//
//  Taninmayan mesaj oldugu gibi doner: yeni bir kural core'a
//  eklenip burada unutulursa kullanici yine de bir mesaj gorur.
// ============================================================

const PASSWORD_MIN = /^Sifre en az (\d+) karakter olmali\.$/;

export function translateValidation(message: string, t: Dictionary): string {
  const v = t.validation;
  const known: Record<string, string> = {
    "Ad soyad cok uzun.": v.fullNameTooLong,
    "Ad soyad en az 2 karakter olmali.": v.fullNameTooShort,
    "Ad soyad yalnizca harf ve bosluk icerebilir.": v.fullNameInvalid,
    "Aydinlatma metnini onaylamaniz gerekiyor.": v.kvkkRequired,
    "E-posta adresi cok uzun.": v.emailTooLong,
    "Gecerli bir cep telefonu numarasi girin.": v.phoneInvalid,
    "Gecerli bir e-posta adresi girin.": v.emailInvalid,
    "Sifre cok uzun.": v.passwordTooLong,
    "Sifrenizi girin.": v.passwordRequired,
    // Adres formu (apps/web/app/[lang]/hesabim/actions.ts)
    "Adres basligi girin.": v.addressTitleRequired,
    "Il girin.": v.cityRequired,
    "Ilce girin.": v.districtRequired,
    "Adres cok kisa.": v.addressTooShort,
    "Adres cok uzun.": v.addressTooLong,
    "Posta kodu 5 haneli olmali.": v.postalCodeInvalid,
    "Posta kodu gecersiz.": v.postalCodeInvalidIntl,
    "Ulke secin.": v.countryRequired,
    // Iletisim formu (apps/web/app/[lang]/iletisim/actions.ts)
    "Adınızı yazın.": v.nameRequired,
    "Ad çok uzun.": v.fullNameTooLong,
    "Geçerli bir e-posta adresi girin.": v.emailInvalid,
    "Konu en az 3 karakter olmalı.": v.subjectTooShort,
    "Konu çok uzun.": v.subjectTooLong,
    "Mesajınız çok kısa.": v.messageTooShort,
    "Mesaj en fazla 3000 karakter olabilir.": v.messageTooLong,
  };

  if (message in known) return known[message];

  const min = PASSWORD_MIN.exec(message);
  if (min) return v.passwordMin(Number(min[1]));

  return message;
}

export function translateFieldErrors(
  fieldErrors: Record<string, string[]>,
  t: Dictionary,
): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([field, messages]) => [
      field,
      messages.map((m) => translateValidation(m, t)),
    ]),
  );
}
