import type { Locale } from "@/i18n/config";

// ============================================================
//  KVKK VERI DOKUMU — DORT DILDE BASLIK VE ETIKETLER
//
//  Dosya musterinin istedigi anda sectigi dilde uretilir.
//  Degerler (ad, adres, urun adi) oldugu gibi yazilir; yalnizca
//  etiketler cevrilir. Duz metin (.txt) — HTML yorumlanmaz.
// ============================================================

export type ExportText = {
  title: string;
  exportedAt: string;
  yes: string;
  no: string;
  account: string;
  email: string;
  fullName: string;
  phone: string;
  emailVerified: string;
  registeredAt: string;
  language: string;
  consents: string;
  emailConsent: string;
  smsConsent: string;
  lastUpdated: string;
  addresses: (n: number) => string;
  noAddresses: string;
  address: string;
  country: string;
  addedAt: string;
  orders: (n: number) => string;
  noOrders: string;
  date: string;
  paymentMethod: string;
  card: string;
  bankTransfer: string;
  subtotal: string;
  discount: string;
  shipping: string;
  total: string;
  coupon: string;
  delivery: string;
  invoiceNo: string;
  trackingNo: string;
  items: string;
  favorites: (n: number) => string;
  noFavorites: string;
  sessions: (n: number) => string;
  noSessions: string;
  device: string;
  lastActive: string;
  openedAt: string;
};

export const EXPORT_TEXT: Record<Locale, ExportText> = {
  tr: {
    title: "TELIF_ETICARET — KİŞİSEL VERİ DÖKÜMÜ",
    exportedAt: "Dışa aktarım tarihi",
    yes: "Evet",
    no: "Hayır",
    account: "HESAP BİLGİLERİ",
    email: "E-posta",
    fullName: "Ad Soyad",
    phone: "Telefon",
    emailVerified: "E-posta doğrulandı",
    registeredAt: "Kayıt tarihi",
    language: "E-posta dili",
    consents: "İZİNLER",
    emailConsent: "E-posta pazarlama izni",
    smsConsent: "SMS pazarlama izni",
    lastUpdated: "Son güncelleme",
    addresses: (n) => `ADRESLER (${n})`,
    noAddresses: "Kayıtlı adres yok.",
    address: "Adres",
    country: "Ülke",
    addedAt: "Eklenme tarihi",
    orders: (n) => `SİPARİŞLER (${n})`,
    noOrders: "Sipariş bulunmuyor.",
    date: "Tarih",
    paymentMethod: "Ödeme yöntemi",
    card: "Kredi kartı",
    bankTransfer: "Havale / EFT",
    subtotal: "Ara toplam",
    discount: "İndirim",
    shipping: "Kargo",
    total: "Genel toplam",
    coupon: "Kupon",
    delivery: "Teslimat",
    invoiceNo: "Fatura no",
    trackingNo: "Takip no",
    items: "Ürünler",
    favorites: (n) => `FAVORİLER (${n})`,
    noFavorites: "Favori ürün yok.",
    sessions: (n) => `AKTİF OTURUMLAR (${n})`,
    noSessions: "Aktif oturum yok.",
    device: "Cihaz",
    lastActive: "Son aktif",
    openedAt: "Açılma",
  },
  en: {
    title: "TELIF_ETICARET — PERSONAL DATA EXPORT",
    exportedAt: "Export date",
    yes: "Yes",
    no: "No",
    account: "ACCOUNT INFORMATION",
    email: "Email",
    fullName: "Full name",
    phone: "Phone",
    emailVerified: "Email verified",
    registeredAt: "Registration date",
    language: "Email language",
    consents: "CONSENTS",
    emailConsent: "Email marketing consent",
    smsConsent: "SMS marketing consent",
    lastUpdated: "Last updated",
    addresses: (n) => `ADDRESSES (${n})`,
    noAddresses: "No saved addresses.",
    address: "Address",
    country: "Country",
    addedAt: "Added on",
    orders: (n) => `ORDERS (${n})`,
    noOrders: "No orders.",
    date: "Date",
    paymentMethod: "Payment method",
    card: "Credit card",
    bankTransfer: "Bank transfer",
    subtotal: "Subtotal",
    discount: "Discount",
    shipping: "Shipping",
    total: "Total",
    coupon: "Coupon",
    delivery: "Delivery",
    invoiceNo: "Invoice no",
    trackingNo: "Tracking no",
    items: "Items",
    favorites: (n) => `FAVOURITES (${n})`,
    noFavorites: "No favourite products.",
    sessions: (n) => `ACTIVE SESSIONS (${n})`,
    noSessions: "No active sessions.",
    device: "Device",
    lastActive: "Last active",
    openedAt: "Opened",
  },
  ru: {
    title: "TELIF_ETICARET — ВЫГРУЗКА ПЕРСОНАЛЬНЫХ ДАННЫХ",
    exportedAt: "Дата выгрузки",
    yes: "Да",
    no: "Нет",
    account: "ДАННЫЕ АККАУНТА",
    email: "Почта",
    fullName: "Имя и фамилия",
    phone: "Телефон",
    emailVerified: "Почта подтверждена",
    registeredAt: "Дата регистрации",
    language: "Язык писем",
    consents: "СОГЛАСИЯ",
    emailConsent: "Согласие на рассылку по почте",
    smsConsent: "Согласие на SMS-рассылку",
    lastUpdated: "Последнее обновление",
    addresses: (n) => `АДРЕСА (${n})`,
    noAddresses: "Нет сохранённых адресов.",
    address: "Адрес",
    country: "Страна",
    addedAt: "Добавлен",
    orders: (n) => `ЗАКАЗЫ (${n})`,
    noOrders: "Заказов нет.",
    date: "Дата",
    paymentMethod: "Способ оплаты",
    card: "Банковская карта",
    bankTransfer: "Банковский перевод",
    subtotal: "Сумма",
    discount: "Скидка",
    shipping: "Доставка",
    total: "Итого",
    coupon: "Купон",
    delivery: "Доставка",
    invoiceNo: "Номер счёта",
    trackingNo: "Трек-номер",
    items: "Товары",
    favorites: (n) => `ИЗБРАННОЕ (${n})`,
    noFavorites: "Нет избранных товаров.",
    sessions: (n) => `АКТИВНЫЕ СЕССИИ (${n})`,
    noSessions: "Нет активных сессий.",
    device: "Устройство",
    lastActive: "Последняя активность",
    openedAt: "Открыта",
  },
  ar: {
    title: "TELIF_ETICARET — تصدير البيانات الشخصية",
    exportedAt: "تاريخ التصدير",
    yes: "نعم",
    no: "لا",
    account: "بيانات الحساب",
    email: "البريد الإلكتروني",
    fullName: "الاسم الكامل",
    phone: "الهاتف",
    emailVerified: "تم تأكيد البريد",
    registeredAt: "تاريخ التسجيل",
    language: "لغة الرسائل",
    consents: "الموافقات",
    emailConsent: "موافقة التسويق عبر البريد",
    smsConsent: "موافقة التسويق عبر الرسائل النصية",
    lastUpdated: "آخر تحديث",
    addresses: (n) => `العناوين (${n})`,
    noAddresses: "لا توجد عناوين محفوظة.",
    address: "العنوان",
    country: "الدولة",
    addedAt: "تاريخ الإضافة",
    orders: (n) => `الطلبات (${n})`,
    noOrders: "لا توجد طلبات.",
    date: "التاريخ",
    paymentMethod: "طريقة الدفع",
    card: "بطاقة ائتمان",
    bankTransfer: "حوالة بنكية",
    subtotal: "المجموع الفرعي",
    discount: "الخصم",
    shipping: "الشحن",
    total: "الإجمالي",
    coupon: "القسيمة",
    delivery: "التوصيل",
    invoiceNo: "رقم الفاتورة",
    trackingNo: "رقم التتبع",
    items: "المنتجات",
    favorites: (n) => `المفضلة (${n})`,
    noFavorites: "لا توجد منتجات مفضلة.",
    sessions: (n) => `الجلسات النشطة (${n})`,
    noSessions: "لا توجد جلسات نشطة.",
    device: "الجهاز",
    lastActive: "آخر نشاط",
    openedAt: "تاريخ الفتح",
  },
};
