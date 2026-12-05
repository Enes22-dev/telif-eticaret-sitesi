import { isCoreLocale, type CoreLocale } from "../i18n/localize";

// ============================================================
//  E-POSTA — DIL DESTEGI VE ORTAK ISKELET
//
//  Musteriye giden her e-posta musterinin dilinde gider:
//    - Hesap e-postalari (dogrulama, sifre...) → istegin dili
//      veya User.locale (son kullanilan dil)
//    - Siparis e-postalari → Order.locale (siparisin verildigi dil)
//    - Pazarlama / guvenlik bildirimleri → User.locale
//
//  Bagllantilar dil onekiyle uretilir (/en/sepet); musteri
//  e-postadaki baglantiya tikladiginda kendi dilinde acar.
//  Arapca RTL: <html dir="rtl"> + hucrelerde text-align.
//
//  MADDE 1.7 — Kullanici/yonetici kaynakli HER deger esc()
//  ile HTML'e girer. Konu satiri ayrica satir sonlarindan
//  temizlenir (baslik enjeksiyonu — bkz. client.ts).
// ============================================================

export type EmailLocale = CoreLocale;

/** Bilinmeyen/bos degerler Turkceye duser. */
export function toEmailLocale(value: string | null | undefined): EmailLocale {
  return value && isCoreLocale(value) ? value : "tr";
}

export const BRAND = {
  name: "(Telif)-ETicaret-Sitesi",
  gold: "#b8912f",
  ink: "#111111",
  muted: "#6b6b6b",
  border: "#e5e0d5",
};

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "https://telif-eticaret-sitesi.example").replace(/\/+$/, "");
}

/** Site ici yol → dil onekli mutlak adres. Turkce oneksiz. */
export function localizedUrl(locale: EmailLocale, path: string): string {
  const prefix = locale === "tr" ? "" : `/${locale}`;
  return `${appUrl()}${prefix}${path}`;
}

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Konu satiri: CR/LF ve kontrol karakterleri atilir, uzunluk sinirlanir. */
export function safeSubject(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 200);
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

export function money(locale: EmailLocale, amount: string): string {
  return locale === "tr" ? `${amount} TL` : `₺${amount}`;
}

function dir(locale: EmailLocale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Hucrelerde "bas" ve "son" hizasi — RTL'de yer degistirir. */
export function align(locale: EmailLocale) {
  return locale === "ar"
    ? { start: "right", end: "left" }
    : { start: "left", end: "right" };
}

export function layout(locale: EmailLocale, inner: string, footerHtml: string): string {
  const d = dir(locale);
  // Arapca icin Latin serif yerine sistem Arap yazitipleri.
  const font =
    locale === "ar"
      ? "Tahoma,'Segoe UI',Arial,sans-serif"
      : "Georgia,'Times New Roman',serif";
  return `<!DOCTYPE html>
<html lang="${locale}" dir="${d}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body dir="${d}" style="margin:0;padding:0;background:#f7f6f3;font-family:${font};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f3;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" dir="${d}" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${BRAND.border};">
        <tr><td style="background:${BRAND.ink};padding:28px;text-align:center;">
          <div dir="ltr" style="color:${BRAND.gold};font-size:22px;letter-spacing:7px;font-weight:bold;font-family:Georgia,'Times New Roman',serif;">${BRAND.name}</div>
        </td></tr>
        <tr><td style="padding:36px 32px;color:${BRAND.ink};font-size:15px;line-height:1.65;text-align:${align(locale).start};">
          ${inner}
        </td></tr>
        <tr><td style="padding:20px 32px;border-top:1px solid ${BRAND.border};color:${BRAND.muted};font-size:11px;line-height:1.6;text-align:center;">
          ${footerHtml}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** `href` her zaman bizim urettigimiz adrestir; yine de kacislanir. */
export function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
    <tr><td style="background:${BRAND.ink};">
      <a href="${esc(href)}" style="display:inline-block;padding:14px 32px;color:${BRAND.gold};text-decoration:none;font-size:13px;letter-spacing:2px;text-transform:uppercase;">${esc(label)}</a>
    </td></tr>
  </table>`;
}

export const P = "margin:0 0 16px;";
export const MUTED = `margin:0;color:${BRAND.muted};font-size:13px;`;

// ============================================================
//  METINLER
//
//  Fonksiyonlar DUZ METIN dondurur; HTML'e girerken cagiran
//  esc() uygular. Kalin yazilacak parca ayri bir alan olarak
//  verilir (HTML sablonu metnin icine gomulmez).
// ============================================================

type Strings = {
  hello: (name: string) => string;
  footerAccount: (domain: string) => string;
  footerOrder: string;
  commercial: { before: string; link: string; after: string; plain: (url: string) => string };
  linkFallback: string;

  verify: { subject: string; body: string; button: string; validity: string; changeSubject: string };
  exists: { subject: string; body: string; ifYou: string; button: string; notYou: string };
  reset: { subject: string; body: string; button: string; validity: string; notYou: string };
  passwordChanged: { subject: string; body: string; notYou: string };
  emailChanged: { subject: string; body: (masked: string) => string; notYou: string };

  order: {
    number: string;
    total: string;
    view: string;
    qty: (n: number) => string;
    paid: { subject: (no: string) => string; body: string };
    preparing: { subject: (no: string) => string; body: (no: string) => string };
    shipped: { subject: (no: string) => string; body: (no: string) => string; carrier: string; tracking: string };
    delivered: { subject: (no: string) => string; body: (no: string) => string; issue: string };
    cancelled: { subject: (no: string) => string; body: (no: string) => string; reason: string; refund: string };
    refunded: { subject: (no: string) => string; body: (no: string) => string; amount: string; timing: string };
  };

  cart: { subject: string; body: string; more: (n: number) => string; button: string; stock: string };
  backInStock: { subject: (product: string) => string; body: string; button: string; stock: string };
  backupCodes: { subject: string; body: (n: number) => string; risk: string; button: string; note: string };
};

const tr: Strings = {
  hello: (n) => `Merhaba ${n},`,
  footerAccount: (d) => `Bu e-posta ${d} tarafından gönderildi.<br>Bu işlemi siz yapmadıysanız bu mesajı yok sayabilirsiniz.`,
  footerOrder: "Sorularınız için müşteri hizmetlerimize ulaşabilirsiniz.",
  commercial: {
    before: "Bu bir ticari elektronik iletidir.",
    link: "Bildirim tercihlerinizi değiştirebilir",
    after: "veya iletileri durdurabilirsiniz.",
    plain: (u) => `Bu bir ticari elektronik iletidir. Bildirim tercihlerinizi ${u} adresinden değiştirebilirsiniz.`,
  },
  linkFallback: "Bağlantı çalışmazsa aşağıdaki adresi tarayıcınıza yapıştırın:",
  verify: {
    subject: "(Telif)-ETicaret-Sitesi hesabınızı doğrulayın",
    body: "(Telif)-ETicaret-Sitesi hesabınız oluşturuldu. Alışverişe başlamak için e-posta adresinizi doğrulayın.",
    button: "Hesabımı doğrula",
    validity: "Bu bağlantı 24 saat geçerlidir ve yalnızca bir kez kullanılabilir.",
    changeSubject: "(Telif)-ETicaret-Sitesi e-posta değişikliğini onaylayın",
  },
  exists: {
    subject: "(Telif)-ETicaret-Sitesi hesabınız hakkında",
    body: "Bu e-posta adresiyle (Telif)-ETicaret-Sitesi'te yeni bir kayıt denemesi yapıldı. Adresiniz zaten kayıtlı olduğu için yeni bir hesap oluşturulmadı.",
    ifYou: "Bu denemeyi siz yaptıysanız ve şifrenizi hatırlamıyorsanız, şifrenizi yenileyebilirsiniz.",
    button: "Şifremi yenile",
    notYou: "Bu denemeyi siz yapmadıysanız herhangi bir işlem yapmanıza gerek yok. Hesabınız güvende.",
  },
  reset: {
    subject: "(Telif)-ETicaret-Sitesi şifre yenileme talebi",
    body: "Şifrenizi yenilemek için bir talep aldık. Yeni şifrenizi belirlemek için aşağıdaki bağlantıya tıklayın.",
    button: "Şifremi yenile",
    validity: "Bu bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir.",
    notYou: "Bu talebi siz yapmadıysanız şifreniz değişmeyecektir; bu mesajı yok sayabilirsiniz.",
  },
  passwordChanged: {
    subject: "(Telif)-ETicaret-Sitesi şifreniz değiştirildi",
    body: "Hesabınızın şifresi az önce değiştirildi ve diğer cihazlardaki oturumlarınız kapatıldı.",
    notYou: "Bu işlemi siz yapmadıysanız hemen müşteri hizmetleri ile iletişime geçin.",
  },
  emailChanged: {
    subject: "(Telif)-ETicaret-Sitesi e-posta adresiniz değiştirildi",
    body: (m) => `Hesabınızın e-posta adresi ${m} olarak değiştirildi.`,
    notYou: "Bu işlemi siz yapmadıysanız hemen müşteri hizmetleri ile iletişime geçin.",
  },
  order: {
    number: "Sipariş numarası",
    total: "Toplam",
    view: "Siparişimi görüntüle",
    qty: (n) => `${n} adet`,
    paid: { subject: (no) => `Siparişiniz alındı — ${no}`, body: "Ödemeniz onaylandı ve siparişiniz alındı. Hazırlanmaya başlandığında sizi bilgilendireceğiz." },
    preparing: { subject: (no) => `Siparişiniz hazırlanıyor — ${no}`, body: (no) => `${no} numaralı siparişiniz hazırlanmaya başladı. Kargoya verildiğinde takip numarasını paylaşacağız.` },
    shipped: { subject: (no) => `Siparişiniz kargoya verildi — ${no}`, body: (no) => `${no} numaralı siparişiniz kargoya verildi.`, carrier: "Kargo firması", tracking: "Takip numarası" },
    delivered: { subject: (no) => `Siparişiniz teslim edildi — ${no}`, body: (no) => `${no} numaralı siparişiniz teslim edildi. Bizi tercih ettiğiniz için teşekkür ederiz.`, issue: "Bir sorun yaşadıysanız sipariş sayfanızdan iade talebi oluşturabilirsiniz." },
    cancelled: { subject: (no) => `Siparişiniz iptal edildi — ${no}`, body: (no) => `${no} numaralı siparişiniz iptal edildi.`, reason: "Sebep", refund: "Ödemeniz alındıysa iade süreci başlatılmıştır. Bankanıza göre 3-10 iş günü içinde hesabınıza yansır." },
    refunded: { subject: (no) => `İadeniz tamamlandı — ${no}`, body: (no) => `${no} numaralı siparişinizin iadesi tamamlandı.`, amount: "İade tutarı", timing: "Tutar bankanıza göre 3-10 iş günü içinde hesabınıza yansır." },
  },
  cart: {
    subject: "Sepetinizde ürünler bekliyor",
    body: "Sepetinizde tamamlanmamış bir alışveriş var. Ürünler sizi bekliyor.",
    more: (n) => `ve ${n} ürün daha`,
    button: "Sepetime git",
    stock: "Stoklar sınırlı olabilir; ürünlerin tükenmesi durumunda sepetinizden düşebilir.",
  },
  backInStock: {
    subject: (p) => `${p} tekrar stokta`,
    body: "Bildirim kurduğunuz ürün tekrar stokta:",
    button: "Ürüne git",
    stock: "Stoklar sınırlı olabilir.",
  },
  backupCodes: {
    subject: "Yedek kodlarınız azalıyor",
    body: (n) => `İki adımlı doğrulama yedek kodlarınızdan ${n} tane kaldı.`,
    risk: "Kodlarınız tükenirse ve telefonunuza erişemezseniz hesabınıza giriş yapamazsınız.",
    button: "Yeni kod üret",
    note: "Bu bir güvenlik bildirimidir; ticari ileti değildir.",
  },
};

const en: Strings = {
  hello: (n) => `Hello ${n},`,
  footerAccount: (d) => `This email was sent by ${d}.<br>If you did not do this, you can ignore this message.`,
  footerOrder: "For any questions, please contact our customer service.",
  commercial: {
    before: "This is a commercial electronic message.",
    link: "You can change your notification preferences",
    after: "or stop these messages.",
    plain: (u) => `This is a commercial electronic message. You can change your notification preferences at ${u}.`,
  },
  linkFallback: "If the button does not work, paste this address into your browser:",
  verify: {
    subject: "Verify your (Telif)-ETicaret-Sitesi account",
    body: "Your (Telif)-ETicaret-Sitesi account has been created. Verify your email address to start shopping.",
    button: "Verify my account",
    validity: "This link is valid for 24 hours and can be used only once.",
    changeSubject: "Confirm your (Telif)-ETicaret-Sitesi email change",
  },
  exists: {
    subject: "About your (Telif)-ETicaret-Sitesi account",
    body: "Someone tried to register on (Telif)-ETicaret-Sitesi with this email address. Since the address is already registered, no new account was created.",
    ifYou: "If this was you and you have forgotten your password, you can reset it.",
    button: "Reset my password",
    notYou: "If this was not you, you do not need to do anything. Your account is safe.",
  },
  reset: {
    subject: "(Telif)-ETicaret-Sitesi password reset request",
    body: "We received a request to reset your password. Click the link below to set a new password.",
    button: "Reset my password",
    validity: "This link is valid for 1 hour and can be used only once.",
    notYou: "If you did not request this, your password will not change; you can ignore this message.",
  },
  passwordChanged: {
    subject: "Your (Telif)-ETicaret-Sitesi password has been changed",
    body: "Your account password was just changed and your sessions on other devices were signed out.",
    notYou: "If you did not do this, contact customer service immediately.",
  },
  emailChanged: {
    subject: "Your (Telif)-ETicaret-Sitesi email address has been changed",
    body: (m) => `Your account email address has been changed to ${m}.`,
    notYou: "If you did not do this, contact customer service immediately.",
  },
  order: {
    number: "Order number",
    total: "Total",
    view: "View my order",
    qty: (n) => `qty ${n}`,
    paid: { subject: (no) => `Order received — ${no}`, body: "Your payment has been confirmed and your order has been received. We will let you know when it is being prepared." },
    preparing: { subject: (no) => `Your order is being prepared — ${no}`, body: (no) => `Your order ${no} is now being prepared. We will share the tracking number once it ships.` },
    shipped: { subject: (no) => `Your order has shipped — ${no}`, body: (no) => `Your order ${no} has been shipped.`, carrier: "Carrier", tracking: "Tracking number" },
    delivered: { subject: (no) => `Your order has been delivered — ${no}`, body: (no) => `Your order ${no} has been delivered. Thank you for choosing us.`, issue: "If there is a problem, you can create a return request from your order page." },
    cancelled: { subject: (no) => `Your order has been cancelled — ${no}`, body: (no) => `Your order ${no} has been cancelled.`, reason: "Reason", refund: "If your payment was taken, the refund has been initiated. It will appear in your account within 3-10 business days depending on your bank." },
    refunded: { subject: (no) => `Your refund is complete — ${no}`, body: (no) => `The refund for your order ${no} is complete.`, amount: "Refund amount", timing: "The amount will appear in your account within 3-10 business days depending on your bank." },
  },
  cart: {
    subject: "Items are waiting in your cart",
    body: "You have an unfinished purchase in your cart. Your items are waiting for you.",
    more: (n) => `and ${n} more item(s)`,
    button: "Go to my cart",
    stock: "Stock may be limited; items may be removed from your cart if they sell out.",
  },
  backInStock: {
    subject: (p) => `${p} is back in stock`,
    body: "The product you asked to be notified about is back in stock:",
    button: "View product",
    stock: "Stock may be limited.",
  },
  backupCodes: {
    subject: "You are running out of backup codes",
    body: (n) => `You have ${n} two-step verification backup code(s) left.`,
    risk: "If you run out of codes and cannot access your phone, you will not be able to sign in.",
    button: "Generate new codes",
    note: "This is a security notification, not a commercial message.",
  },
};

const ru: Strings = {
  hello: (n) => `Здравствуйте, ${n}!`,
  footerAccount: (d) => `Это письмо отправлено сайтом ${d}.<br>Если это были не вы, просто проигнорируйте его.`,
  footerOrder: "По любым вопросам обращайтесь в нашу службу поддержки.",
  commercial: {
    before: "Это рекламное электронное сообщение.",
    link: "Вы можете изменить настройки уведомлений",
    after: "или отказаться от рассылки.",
    plain: (u) => `Это рекламное электронное сообщение. Изменить настройки уведомлений: ${u}.`,
  },
  linkFallback: "Если кнопка не работает, вставьте этот адрес в браузер:",
  verify: {
    subject: "Подтвердите аккаунт (Telif)-ETicaret-Sitesi",
    body: "Ваш аккаунт (Telif)-ETicaret-Sitesi создан. Подтвердите адрес электронной почты, чтобы начать покупки.",
    button: "Подтвердить аккаунт",
    validity: "Ссылка действует 24 часа и может быть использована только один раз.",
    changeSubject: "Подтвердите смену почты в (Telif)-ETicaret-Sitesi",
  },
  exists: {
    subject: "О вашем аккаунте (Telif)-ETicaret-Sitesi",
    body: "С этим адресом почты попытались зарегистрироваться в (Telif)-ETicaret-Sitesi. Адрес уже зарегистрирован, поэтому новый аккаунт не создан.",
    ifYou: "Если это были вы и вы забыли пароль, его можно восстановить.",
    button: "Восстановить пароль",
    notYou: "Если это были не вы, ничего делать не нужно. Ваш аккаунт в безопасности.",
  },
  reset: {
    subject: "Восстановление пароля (Telif)-ETicaret-Sitesi",
    body: "Мы получили запрос на восстановление пароля. Нажмите на ссылку ниже, чтобы задать новый пароль.",
    button: "Восстановить пароль",
    validity: "Ссылка действует 1 час и может быть использована только один раз.",
    notYou: "Если вы не отправляли запрос, пароль не изменится; просто проигнорируйте это письмо.",
  },
  passwordChanged: {
    subject: "Пароль (Telif)-ETicaret-Sitesi изменён",
    body: "Пароль вашего аккаунта только что изменён, сессии на других устройствах завершены.",
    notYou: "Если это были не вы, немедленно свяжитесь со службой поддержки.",
  },
  emailChanged: {
    subject: "Почта аккаунта (Telif)-ETicaret-Sitesi изменена",
    body: (m) => `Адрес почты вашего аккаунта изменён на ${m}.`,
    notYou: "Если это были не вы, немедленно свяжитесь со службой поддержки.",
  },
  order: {
    number: "Номер заказа",
    total: "Итого",
    view: "Посмотреть заказ",
    qty: (n) => `${n} шт.`,
    paid: { subject: (no) => `Заказ принят — ${no}`, body: "Оплата подтверждена, заказ принят. Мы сообщим, когда начнём его готовить." },
    preparing: { subject: (no) => `Заказ готовится — ${no}`, body: (no) => `Заказ ${no} готовится к отправке. Мы пришлём трек-номер после отправки.` },
    shipped: { subject: (no) => `Заказ отправлен — ${no}`, body: (no) => `Заказ ${no} передан в доставку.`, carrier: "Служба доставки", tracking: "Трек-номер" },
    delivered: { subject: (no) => `Заказ доставлен — ${no}`, body: (no) => `Заказ ${no} доставлен. Спасибо, что выбрали нас.`, issue: "Если возникла проблема, оформите возврат на странице заказа." },
    cancelled: { subject: (no) => `Заказ отменён — ${no}`, body: (no) => `Заказ ${no} отменён.`, reason: "Причина", refund: "Если оплата была списана, возврат уже запущен. Средства поступят в течение 3-10 рабочих дней в зависимости от банка." },
    refunded: { subject: (no) => `Возврат выполнен — ${no}`, body: (no) => `Возврат по заказу ${no} выполнен.`, amount: "Сумма возврата", timing: "Средства поступят в течение 3-10 рабочих дней в зависимости от банка." },
  },
  cart: {
    subject: "В вашей корзине ждут товары",
    body: "В корзине осталась незавершённая покупка. Товары ждут вас.",
    more: (n) => `и ещё ${n} товар(ов)`,
    button: "Перейти в корзину",
    stock: "Количество ограничено; если товар закончится, он может исчезнуть из корзины.",
  },
  backInStock: {
    subject: (p) => `${p} снова в наличии`,
    body: "Товар, о котором вы просили сообщить, снова в наличии:",
    button: "Перейти к товару",
    stock: "Количество может быть ограничено.",
  },
  backupCodes: {
    subject: "Резервные коды заканчиваются",
    body: (n) => `У вас осталось резервных кодов двухэтапной проверки: ${n}.`,
    risk: "Если коды закончатся, а доступа к телефону не будет, вы не сможете войти в аккаунт.",
    button: "Создать новые коды",
    note: "Это уведомление безопасности, а не рекламное сообщение.",
  },
};

const ar: Strings = {
  hello: (n) => `مرحبًا ${n}،`,
  footerAccount: (d) => `أُرسلت هذه الرسالة من ${d}.<br>إذا لم تقم بهذا الإجراء يمكنك تجاهل الرسالة.`,
  footerOrder: "لأي استفسار يمكنك التواصل مع خدمة العملاء.",
  commercial: {
    before: "هذه رسالة إلكترونية تجارية.",
    link: "يمكنك تغيير تفضيلات الإشعارات",
    after: "أو إيقاف هذه الرسائل.",
    plain: (u) => `هذه رسالة إلكترونية تجارية. يمكنك تغيير تفضيلات الإشعارات من ${u}.`,
  },
  linkFallback: "إذا لم يعمل الزر، انسخ هذا العنوان والصقه في المتصفح:",
  verify: {
    subject: "تأكيد حسابك في (Telif)-ETicaret-Sitesi",
    body: "تم إنشاء حسابك في (Telif)-ETicaret-Sitesi. أكّد بريدك الإلكتروني لبدء التسوق.",
    button: "تأكيد حسابي",
    validity: "هذا الرابط صالح لمدة 24 ساعة ويمكن استخدامه مرة واحدة فقط.",
    changeSubject: "تأكيد تغيير البريد الإلكتروني في (Telif)-ETicaret-Sitesi",
  },
  exists: {
    subject: "بخصوص حسابك في (Telif)-ETicaret-Sitesi",
    body: "جرت محاولة تسجيل جديدة في (Telif)-ETicaret-Sitesi بهذا البريد الإلكتروني. لم يُنشأ حساب جديد لأن العنوان مسجّل مسبقًا.",
    ifYou: "إذا كنت أنت من حاول ونسيت كلمة المرور، يمكنك إعادة تعيينها.",
    button: "إعادة تعيين كلمة المرور",
    notYou: "إذا لم تكن أنت، فلا حاجة لأي إجراء. حسابك آمن.",
  },
  reset: {
    subject: "طلب إعادة تعيين كلمة مرور (Telif)-ETicaret-Sitesi",
    body: "تلقّينا طلبًا لإعادة تعيين كلمة المرور. اضغط على الرابط أدناه لتعيين كلمة مرور جديدة.",
    button: "إعادة تعيين كلمة المرور",
    validity: "هذا الرابط صالح لمدة ساعة واحدة ويمكن استخدامه مرة واحدة فقط.",
    notYou: "إذا لم تطلب ذلك فلن تتغير كلمة المرور؛ يمكنك تجاهل هذه الرسالة.",
  },
  passwordChanged: {
    subject: "تم تغيير كلمة مرور (Telif)-ETicaret-Sitesi",
    body: "تم تغيير كلمة مرور حسابك للتو وأُغلقت جلساتك على الأجهزة الأخرى.",
    notYou: "إذا لم تقم بذلك، تواصل مع خدمة العملاء فورًا.",
  },
  emailChanged: {
    subject: "تم تغيير بريدك الإلكتروني في (Telif)-ETicaret-Sitesi",
    body: (m) => `تم تغيير البريد الإلكتروني لحسابك إلى ${m}.`,
    notYou: "إذا لم تقم بذلك، تواصل مع خدمة العملاء فورًا.",
  },
  order: {
    number: "رقم الطلب",
    total: "الإجمالي",
    view: "عرض طلبي",
    qty: (n) => `الكمية: ${n}`,
    paid: { subject: (no) => `تم استلام طلبك — ${no}`, body: "تم تأكيد الدفع واستلام طلبك. سنُعلمك عند بدء تجهيزه." },
    preparing: { subject: (no) => `طلبك قيد التجهيز — ${no}`, body: (no) => `بدأ تجهيز طلبك رقم ${no}. سنرسل رقم التتبع عند الشحن.` },
    shipped: { subject: (no) => `تم شحن طلبك — ${no}`, body: (no) => `تم شحن طلبك رقم ${no}.`, carrier: "شركة الشحن", tracking: "رقم التتبع" },
    delivered: { subject: (no) => `تم تسليم طلبك — ${no}`, body: (no) => `تم تسليم طلبك رقم ${no}. شكرًا لاختيارك لنا.`, issue: "إذا واجهت مشكلة يمكنك إنشاء طلب إرجاع من صفحة الطلب." },
    cancelled: { subject: (no) => `تم إلغاء طلبك — ${no}`, body: (no) => `تم إلغاء طلبك رقم ${no}.`, reason: "السبب", refund: "إذا تم خصم المبلغ فقد بدأت عملية الاسترداد، ويظهر في حسابك خلال 3-10 أيام عمل حسب البنك." },
    refunded: { subject: (no) => `اكتمل الاسترداد — ${no}`, body: (no) => `اكتمل استرداد المبلغ لطلبك رقم ${no}.`, amount: "مبلغ الاسترداد", timing: "يظهر المبلغ في حسابك خلال 3-10 أيام عمل حسب البنك." },
  },
  cart: {
    subject: "منتجات بانتظارك في سلتك",
    body: "لديك عملية شراء لم تكتمل في سلتك. منتجاتك بانتظارك.",
    more: (n) => `و${n} منتجات أخرى`,
    button: "الذهاب إلى السلة",
    stock: "قد تكون الكميات محدودة؛ وقد تُزال المنتجات من سلتك إذا نفدت.",
  },
  backInStock: {
    subject: (p) => `${p} متوفر مجددًا`,
    body: "المنتج الذي طلبت إشعارك به متوفر مجددًا:",
    button: "عرض المنتج",
    stock: "قد تكون الكميات محدودة.",
  },
  backupCodes: {
    subject: "رموزك الاحتياطية على وشك النفاد",
    body: (n) => `تبقّى لديك ${n} من رموز التحقق بخطوتين الاحتياطية.`,
    risk: "إذا نفدت الرموز ولم تتمكن من الوصول إلى هاتفك، فلن تتمكن من تسجيل الدخول.",
    button: "إنشاء رموز جديدة",
    note: "هذا إشعار أمني وليس رسالة تجارية.",
  },
};

const STRINGS: Record<EmailLocale, Strings> = { tr, en, ru, ar };

export function emailStrings(locale: EmailLocale): Strings {
  return STRINGS[locale];
}

/** Hesap e-postalarinin alt bilgisi (alan adi kacislanir). */
export function accountFooter(locale: EmailLocale): string {
  return STRINGS[locale].footerAccount(esc(appUrl().replace(/^https?:\/\//, "")));
}

/** MADDE 7 (IYS) — ticari iletide ret hakki ACIKCA belirtilir. */
export function commercialFooter(locale: EmailLocale): string {
  const c = STRINGS[locale].commercial;
  return `${esc(c.before)}
    <a href="${esc(localizedUrl(locale, "/hesabim/bildirim-tercihleri"))}" style="color:${BRAND.muted};">${esc(c.link)}</a>
    ${esc(c.after)}`;
}
