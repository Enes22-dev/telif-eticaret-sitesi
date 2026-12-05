// ============================================================
//  SOZLUK — TURKCE (KAYNAK)
//
//  Bu dosya TEK KAYNAKTIR: en/ru/ar sozlukleri `Dictionary`
//  tipine karsi yazilir, eksik bir anahtar ORADA DERLEME
//  HATASI verir — sessizce Turkce kalmaz.
//
//  Ad alanlari (header, home, ...) sayfa/bilesen gruplarina
//  karsilik gelir; her asama kendi grubunu ekler.
// ============================================================

const tr = {
  languageSwitcher: {
    srLabel: "Dil seçimi",
  },

  header: {
    account: "Hesabım",
    login: "Giriş yap",
    loginShort: "Giriş",
    register: "Kayıt ol",
    registerShort: "Kayıt",
    homeAria: "(Telif)-ETicaret-Sitesi ana sayfa",
    backToCollections: "Koleksiyon seçimine dön",
    collectionSelection: "Koleksiyon seçimi",
    favorites: "Favorilerim",
    brandHomeAria: (brand: string) => `${brand} ana sayfa`,
    cartAria: (count: number) => `Sepet — ${count} ürün`,
  },

  home: {
    metaTitle: "(Telif)-ETicaret-Sitesi — Premium Nargile Takımları ve Aksesuarları",
    metaDescription:
      "Premium nargile takımları, geleneksel gövdeler ve el yapımı aksesuarlar. (Telif)-ETicaret-Sitesi, demo-klasik, demo-modern ve demo-sade koleksiyonları tek çatı altında.",
    pagesHeading: "Sayfalarımız",
    pagesPreparing: "Sayfalar hazırlanıyor.",
    comingSoon: "Yakında",
    comingSoonAria: (name: string) => `${name} — yakında`,
  },

  common: {
    productCount: (n: number) => `${n} ürün`,
    close: "Kapat",
    back: "Geri dön",
    previous: "Önceki",
    next: "Sonraki",
    previousPage: "Önceki sayfa",
    nextPage: "Sonraki sayfa",
    pagination: "Sayfalama",
    breadcrumb: "Sayfa yolu",
    inPageNav: "Sayfa içi gezinme",
    processing: "İşleniyor",
    confirm: "Onayla",
    cancel: "Vazgeç",
    copied: "Kopyalandı",
  },

  footer: {
    quickAccess: "Hızlı Erişim",
    customerService: "Müşteri Hizmetleri",
    info: "Bilgilendirme",
    home: "Ana Sayfa",
    contact: "İletişim",
    about: "Hakkımızda",
    orderTracking: "Sipariş Takibi",
    shipping: "Kargo & Teslimat",
    returns: "İade & Değişim",
    privacy: "Gizlilik Politikası",
    kvkk: "KVKK Aydınlatma Metni",
    distanceSales: "Mesafeli Satış Sözleşmesi",
    cookiePolicy: "Çerez Politikası",
    sellerInfo: "Satıcı Bilgileri",
    copyright: (year: number, brand: string) =>
      `© ${year} ${brand}. Tüm hakları saklıdır.`,
  },

  carousel: {
    label: "Öne çıkan görseller",
    previous: "Önceki görsel",
    next: "Sonraki görsel",
    goTo: (n: number) => `${n}. görsele git`,
  },

  collection: {
    notFound: "Koleksiyon bulunamadı",
    categoryNotFound: "Kategori bulunamadı",
    categoryMetaDescription: (page: string, category: string) =>
      `${page} ${category} ürünleri.`,
    categories: "Kategorilerimiz",
    noCategories: "Bu sayfada henüz kategori bulunmuyor.",
    products: "Ürünler",
    allProducts: "Tüm ürünler",
    allProductsTitle: "Tüm Ürünler",
    productsOf: (name: string) => `${name} Ürünleri`,
    homeOf: (name: string) => `${name} ana sayfası`,
    backToPage: (name: string) => `${name} sayfasına dön`,
    backToHome: "Ana sayfaya dön",
    noProducts: "Bu koleksiyonda henüz ürün bulunmuyor.",
    noProductsInCategory: "Bu kategoride şu anda ürün bulunmuyor.",
    noSearchResults: "Aramanıza uygun ürün bulunamadı.",
    clearFilters: "Filtreleri temizle",
    searchPlaceholder: "Ürün ara — peçete, kürdan, bardak altlığı...",
    search: "Ara",
    categoryFilter: "Kategori filtresi",
    all: "Tümü",
    featured: "Öne Çıkan Ürünler",
  },

  product: {
    notFound: "Ürün bulunamadı",
    similar: "Benzer Ürünler",
    badgeNew: "Yeni",
    badgePopular: "Popüler",
    badgeDiscount: "İndirim",
    addFavorite: "Favorilere ekle",
    removeFavorite: "Favorilerden çıkar",
    addToCart: "Sepete ekle",
    adding: "Ekleniyor",
    noImage: "Görsel yok",
    zoomImage: "Görseli büyüt",
    imageN: (n: number) => `${n}. görsel`,
    zoomedImage: (name: string) => `${name} — büyütülmüş görsel`,
    option: "Seçenek",
    decreaseQty: "Adedi azalt",
    increaseQty: "Adedi artır",
    notifyWhenInStock: "Stoğa gelince haber ver",
    cancelStockAlert: "Bildirimi iptal et",
    inquire: "Bilgi al",
    description: "Ürün Açıklaması",
  },

  errors: {
    generic: "İşlem tamamlanamadı.",
    invalidRequest: "Geçersiz istek.",
    tooManyAttempts: "Çok fazla deneme yapıldı. Lütfen bir süre sonra tekrar deneyin.",
    genericLater: "İşlem tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
    checkForm: "Lütfen formu kontrol edin.",
  },

  cart: {
    title: "Sepetim",
    empty: "Sepetiniz boş",
    emptyHint: "Koleksiyonlara göz atarak alışverişe başlayabilirsiniz.",
    goToCollections: "Koleksiyonlara git",
    problemNotice: "Sepetinizde sorunlu ürünler var. Ödemeye geçmeden önce düzeltilmeli.",
    fixCart: "Sepeti düzelt",
    problemUnavailable: "Artık satışta değil",
    problemOutOfStock: "Tükendi",
    problemInsufficientStock: "Yeterli stok yok",
    removeItem: (name: string) => `${name} — sepetten çıkar`,
    summary: "Sipariş Özeti",
    couponCode: "Kupon kodu",
    apply: "Uygula",
    remove: "Kaldır",
    discountAmount: (amount: string) => `−₺${amount} indirim`,
    subtotal: "Ara toplam",
    discount: "İndirim",
    shipping: "Kargo",
    free: "Ücretsiz",
    shippingCountry: "Teslimat ülkesi",
    shippingEstimateNote:
      "Tahmini tutardır; kesin kargo ücreti ödeme adımında seçtiğiniz adrese göre hesaplanır.",
    toFreeShipping: (amount: string) => `Ücretsiz kargoya ₺${amount} kaldı.`,
    total: "Toplam",
    checkout: "Ödemeye geç",
    continueShopping: "Alışverişe devam et",
  },

  cartMsg: {
    notForSale: "Bu ürün şu anda satışta değil.",
    noLongerForSale: "Bu ürün artık satışta değil.",
    outOfStock: "Bu ürün stokta kalmadı.",
    maxPerItem: (n: number) => `Bir üründen en fazla ${n} adet alabilirsiniz.`,
    onlyNInStock: (n: number) => `Stokta yalnızca ${n} adet var.`,
    maxItems: (n: number) => `Sepetinizde en fazla ${n} farklı ürün olabilir.`,
    added: "Ürün sepete eklendi.",
    invalidQuantity: "Geçersiz adet.",
    itemNotFound: "Ürün sepetinizde bulunamadı.",
    updated: "Sepet güncellendi.",
    removed: "Ürün sepetten çıkarıldı.",
    cleared: "Sepet boşaltıldı.",
    noProblems: "Sepetinizde sorun yok.",
    fixed: "Sepetiniz güncellendi.",
  },

  couponMsg: {
    enterCode: "Lütfen bir kupon kodu girin.",
    cartEmpty: "Sepetiniz boş.",
    invalid: "Kupon kodu geçersiz.",
    usageLimit: "Bu kuponun kullanım hakkı dolmuş.",
    alreadyUsed: "Bu kuponu daha önce kullandınız.",
    minOrder: (amount: string) => `Bu kupon en az ₺${amount} tutarındaki sepetlerde geçerli.`,
    minOrderGeneric: "Sepet tutarı bu kupon için yeterli değil.",
    applied: (amount: string) => `Kupon uygulandı. ₺${amount} indirim.`,
    removed: "Kupon kaldırıldı.",
  },

  cookies: {
    title: "Çerez tercihleri",
    introBefore: "Sitenin çalışması için gereken çerezleri kullanıyoruz. Analitik ve pazarlama çerezleri",
    introStrong: "yalnızca siz onay verirseniz",
    introAfter: " yüklenir.",
    moreInfo: "Ayrıntılı bilgi",
    required: "Zorunlu",
    requiredAria: "Zorunlu çerezler — kapatılamaz",
    requiredDescription: "Oturum ve güvenlik çerezleri. Sitenin çalışması için gerekli; kapatılamaz.",
    categories: {
      analytics: {
        label: "Analitik",
        description: "Ziyaretçi sayısını ve sayfa gezinme alışkanlıklarını ölçer.",
      },
      marketing: {
        label: "Pazarlama",
        description: "İlgi alanlarınıza uygun kampanya gösterilmesini sağlar.",
      },
      preferences: {
        label: "Tercihler",
        description: "Dil, para birimi ve görünüm tercihlerinizi hatırlar.",
      },
    },
    acceptAll: "Tümünü kabul et",
    rejectAll: "Tümünü reddet",
    save: "Seçimimi kaydet",
    settings: "Ayarlar",
    withdraw: "Çerez tercihimi sıfırla",
    withdrawing: "Sıfırlanıyor",
    withdrawn: "Çerez tercihiniz sıfırlandı. Sayfayı yenilediğinizde tercih bildirimi yeniden gösterilecek.",
  },

  checkout: {
    title: "Ödeme",
    redirectingToBank: "Bankanıza yönlendiriliyorsunuz…",
    deliveryAddress: "Teslimat adresi",
    noAddress: "Kayıtlı adresiniz yok.",
    addAddress: "Adres ekle",
    addNewAddress: "Yeni adres ekle",
    default: "Varsayılan",
    billing: "Fatura bilgileri",
    individual: "Bireysel",
    corporate: "Kurumsal",
    tcId: "TC Kimlik No",
    tcIdHint: "Fatura için gereklidir.",
    companyTitle: "Firma unvanı",
    taxNumber: "Vergi numarası",
    taxOffice: "Vergi dairesi",
    paymentMethod: "Ödeme yöntemi",
    creditCard: "Kredi kartı",
    bankTransfer: "Havale / EFT",
    cardHolder: "Kart üzerindeki isim",
    cardNumber: "Kart numarası",
    month: "Ay",
    year: "Yıl",
    installment: "Taksit",
    singlePayment: "Tek çekim",
    installments: (n: number) => `${n} taksit`,
    secureNotice:
      "Ödemeniz 3D Secure ile bankanız üzerinden alınır. Kart bilgileriniz sistemimizde saklanmaz.",
    accountHolder: "Hesap sahibi",
    bankInfoLater: "Banka bilgileri sipariş sonrası gösterilecektir.",
    transferNotice:
      "Siparişiniz ödeme onaylandıktan sonra hazırlanmaya başlar. Açıklama kısmına sipariş numaranızı yazmayı unutmayın.",
    orderNote: "Sipariş notu (isteğe bağlı)",
    orderNotePlaceholder: "Teslimat için not",
    contractLink: "Mesafeli satış sözleşmesini",
    contractAccept: " okudum ve kabul ediyorum.",
    placeOrder: "Siparişi tamamla",
    backToCart: "Sepete dön",
    orderCreated: "Siparişiniz oluşturuldu",
    transferInstructions:
      "Ödemenizi aşağıdaki hesaba yaptıktan sonra siparişiniz hazırlanmaya başlar.",
    orderNumber: "Sipariş numarası",
    amount: "Tutar",
    referenceBefore: "Açıklama kısmına ",
    referenceAfter: " yazmayı unutmayın.",
    viewOrder: "Siparişimi görüntüle",
  },

  checkoutMsg: {
    checkForm: "Lütfen formu kontrol edin.",
    corporateRequired: "Kurumsal fatura için unvan ve vergi numarası gerekli.",
    noInstallmentForTransfer: "Havale ile taksit yapılamaz.",
    checkCard: "Kart bilgilerini kontrol edin.",
    orderNotFound: "Sipariş bulunamadı.",
    paymentFailed: "Ödeme başlatılamadı. Kart bilgilerinizi kontrol edip tekrar deneyin.",
    addressNotFound: "Adres bulunamadı.",
    productUnavailable: (name: string) => `"${name}" artık satışta değil.`,
    insufficientStock: (name: string, remaining: number) =>
      `"${name}" için yeterli stok yok (kalan: ${remaining}).`,
    invalidTotal: "Sipariş tutarı geçersiz.",
    couponExhausted: "Kupon kullanım hakkı dolmuş. Lütfen sepetinizi kontrol edin.",
    orderFailed: "Sipariş oluşturulamadı. Lütfen tekrar deneyin.",
  },

  paymentFailed: {
    title: "Ödeme tamamlanamadı",
    description:
      "Ödemeniz alınamadı ve siparişiniz oluşturulmadı. Hesabınızdan herhangi bir tutar çekilmedi.",
    reference: (n: string) => `İşlem numarası: ${n}`,
    whatToDo: "Ne yapabilirsiniz",
    tip1: "Kart bilgilerinizi kontrol edip tekrar deneyin.",
    tip2: "Farklı bir kart veya havale ile ödemeyi deneyin.",
    tip3: "Sorun devam ederse bankanızla iletişime geçin.",
    retry: "Tekrar dene",
    support: "Müşteri hizmetleri",
  },

  order: {
    title: "Siparişiniz",
    received: "Siparişiniz alındı",
    awaitingPaymentNotice: "Ödemeniz onaylandıktan sonra siparişiniz hazırlanmaya başlar.",
    preparingNotice:
      "Siparişiniz hazırlanmaya başlandı. Kargoya verildiğinde bilgilendirileceksiniz.",
    copyOrderNumber: "Sipariş numarasını kopyala",
    transferDetails: "Havale bilgileri",
    copyIban: "IBAN kopyala",
    transferCheckNotice: "Ödemeniz kontrol edildikten sonra siparişiniz hazırlanmaya başlar.",
    myOrders: "Siparişlerim",
  },

  orderMsg: {
    notFound: "Sipariş bulunamadı.",
    alreadyShipped: "Siparişiniz kargoya verildi. İptal yerine iade talebi oluşturabilirsiniz.",
    cancelNotAllowed: "Bu sipariş için iptal talebi oluşturulamaz.",
    refundNotAllowed: "Bu sipariş için iade talebi oluşturulamaz.",
    trackNotFound: "Sipariş bulunamadı. Bilgileri kontrol edin.",
    found: "Sipariş bulundu.",
    reasonRequired: "Lütfen bir sebep yazın (en az 5 karakter).",
    cancelRequested: "İptal talebiniz alındı. En kısa sürede değerlendirilecek.",
    refundRequested: "İade talebiniz alındı. En kısa sürede değerlendirilecek.",
  },

  orderStatus: {
    PENDING_PAYMENT: "Ödeme bekleniyor",
    PAID: "Ödeme alındı",
    PREPARING: "Hazırlanıyor",
    SHIPPED: "Kargoya verildi",
    DELIVERED: "Teslim edildi",
    CANCEL_REQUESTED: "İptal talebi alındı",
    CANCELLED: "İptal edildi",
    REFUND_REQUESTED: "İade talebi alındı",
    REFUNDED: "İade edildi",
  },

  track: {
    title: "Sipariş Takibi",
    metaDescription:
      "Sipariş numaranız ve e-posta adresinizle siparişinizin durumunu sorgulayın.",
    intro:
      "Sipariş numaranız ve sipariş verirken kullandığınız e-posta adresiyle siparişinizin durumunu sorgulayabilirsiniz.",
    emailHint: "Sipariş verirken kullandığınız e-posta adresi.",
    search: "Sorgula",
    searching: "Sorgulanıyor",
    stepReceived: "Sipariş alındı",
    stepShipped: "Kargoya verildi",
    stepDelivered: "Teslim edildi",
    currentStatus: "Güncel durum",
    loginBefore: "Sipariş detaylarını görmek için",
    loginLink: "giriş yapın",
    loginAfter: ".",
  },

  fields: {
    email: "E-posta",
    emailPlaceholder: "ornek@eposta.com",
    emailMissingAt: "E-posta adresi \"@\" işareti içermeli.",
    phone: "Telefon",
    countryCode: "Ülke kodu",
    phoneHintTr: "Başında 0 olmadan giriniz. En fazla 10 rakam.",
    phoneHintOther: (dial: string) =>
      `Seçili ülke kodu: +${dial}. Numarayı başında 0 olmadan giriniz.`,
    passwordHint: (min: number) => `En az ${min} karakter.`,
    passwordTooShort: (min: number, length: number) =>
      `En az ${min} karakter girin (${length}/${min}).`,
  },

  auth: {
    invalidCredentials: "E-posta veya şifreniz hatalı.",
    registerSuccess:
      "Kaydınız oluşturuldu. E-posta adresinize gönderilen bağlantı ile hesabınızı doğrulayın.",
    fieldProblems: (count: number) =>
      count === 1
        ? "Bir alanda sorun var. Aşağıdaki uyarıyı kontrol edin."
        : `${count} alanda sorun var. Aşağıdaki uyarıları kontrol edin.`,
    captchaFailed: "Doğrulama başarısız. Lütfen tekrar deneyin.",
    verificationMailFailed:
      "Hesabınız oluşturuldu ancak doğrulama e-postası şu an gönderilemedi. Birkaç dakika sonra giriş sayfasından yeni bir doğrulama bağlantısı isteyin.",
    locked: (minutes: number) =>
      `Çok fazla başarısız deneme yapıldı. Lütfen ${minutes} dakika sonra tekrar deneyin.`,
    suspended: "Hesabınız askıya alınmış. Lütfen müşteri hizmetleri ile iletişime geçin.",
    emailNotVerified: "Hesabınızı kullanmadan önce e-posta adresinizi doğrulamanız gerekiyor.",
    invalidVerifyLink: "Geçersiz doğrulama bağlantısı.",
    verifyLinkExpired: "Bağlantı geçersiz veya süresi dolmuş. Yeni bir bağlantı isteyin.",
    alreadyVerified: "Hesabınız zaten doğrulanmış. Giriş yapabilirsiniz.",
    emailVerified: "E-posta adresiniz doğrulandı. Artık giriş yapabilirsiniz.",
    resendSent: "Adres kayıtlıysa ve henüz doğrulanmamışsa, yeni bir bağlantı gönderildi.",
    mailUnavailable: "Şu an e-posta gönderilemiyor. Lütfen birkaç dakika sonra tekrar deneyin.",
    resetSent: "Adres kayıtlıysa, şifre yenileme bağlantısı e-posta ile gönderildi.",
    passwordsMismatch: "Şifreler eşleşmiyor.",
    resetLinkExpired:
      "Bağlantı geçersiz veya süresi dolmuş. Yeni bir yenileme bağlantısı isteyin.",
    passwordUpdated: "Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.",
  },

  twoFactor: {
    alreadyEnabled: "İki adımlı doğrulama zaten etkin.",
    setupNotStarted: "Kurulum başlatılmamış. Lütfen baştan deneyin.",
    invalidCode: "Kod doğrulanamadı. Tekrar deneyin.",
    enabled:
      "İki adımlı doğrulama etkinleştirildi. Yedek kodlarınızı güvenli bir yere kaydedin.",
    adminCannotDisable: "Yönetici hesaplarında iki adımlı doğrulama kapatılamaz.",
    wrongPassword: "Şifreniz hatalı.",
    disabled: "İki adımlı doğrulama kapatıldı.",
    notEnabled: "İki adımlı doğrulama etkin değil.",
    backupRegenerated:
      "Yeni yedek kodlarınız hazır. Güvenli bir yere kaydedin — eski kodlar artık geçersiz.",
    sessionExpired: "Oturum süresi doldu. Lütfen tekrar giriş yapın.",
  },

  authUi: {
    loginTitle: "Giriş yap",
    loginSubtitle: "Hesabınıza erişmek için bilgilerinizi girin.",
    noAccount: "Hesabın yok mu?",
    haveAccount: "Zaten hesabın var mı?",
    password: "Şifre",
    rememberMe: "Beni hatırla",
    forgotPassword: "Şifremi unuttum",
    loggingIn: "Giriş yapılıyor",
    registerTitle: "Hesap oluştur",
    registerSubtitle: "Siparişlerini takip etmek ve hızlı alışveriş yapmak için.",
    creating: "Oluşturuluyor",
    fullName: "Ad Soyad",
    fullNamePlaceholder: "Adınız ve soyadınız",
    kvkkLink: "KVKK aydınlatma metnini",
    kvkkAccept: " okudum ve kişisel verilerimin işlenmesini onaylıyorum.",
    marketingEmail: "Kampanya ve yeniliklerden e-posta ile haberdar olmak istiyorum.",
    marketingSms: "SMS ile bilgilendirme almak istiyorum.",
    checkEmailTitle: "E-postanı kontrol et",
    checkEmailSubtitle: "Hesabını doğrulamak için gönderdiğimiz bağlantıya tıkla.",
    backToLogin: "Giriş sayfasına dön",
    linkValidity: "Bağlantı 24 saat geçerlidir. E-posta gelmediyse spam klasörünü kontrol et.",
    verifyEmailTitle: "E-posta doğrulama",
    verifiedTitle: "E-postanız doğrulandı",
    verifiedSubtitle: "Hesabınız artık kullanıma hazır.",
    questions: "Sorunuz mu var?",
    writeUs: "Bize yazın",
    verifyFailedTitle: "Doğrulama tamamlanamadı",
    verifyFailedSubtitle: "Bağlantı geçersiz veya süresi dolmuş olabilir.",
    verifyLinkInfo:
      "Doğrulama bağlantıları 24 saat geçerlidir ve yalnızca bir kez kullanılabilir. Yeni bir bağlantı isteyebilirsiniz.",
    checkSpam: "E-posta gelmediyse spam klasörünü kontrol et.",
    sending: "Gönderiliyor",
    sendNewLink: "Yeni bağlantı gönder",
    twoFactorTitle: "İki adımlı doğrulama",
    twoFactorSubtitle: "Doğrulama uygulamandaki 6 haneli kodu gir.",
    twoFactorBackupSubtitle:
      "Yedek kodlarından birini gir. Her kod yalnızca bir kez kullanılabilir.",
    cancelAndLogout: "Vazgeç ve çıkış yap",
    backupCode: "Yedek kod",
    verificationCode: "Doğrulama kodu",
    verifying: "Doğrulanıyor",
    verify: "Doğrula",
    useAuthenticator: "Doğrulama uygulamasını kullan",
    useBackupCode: "Yedek kod kullan",
    resetPasswordTitle: "Şifre yenile",
    passwordUpdatedTitle: "Şifreniz güncellendi",
    passwordUpdatedSubtitle: "Yeni şifrenizle giriş yapabilirsiniz.",
    otherSessionsClosed: "Güvenliğiniz için diğer cihazlardaki oturumlarınız kapatıldı.",
    newPasswordTitle: "Yeni şifre belirle",
    newPasswordSubtitle: "Hesabınız için yeni bir şifre oluşturun.",
    newPassword: "Yeni şifre",
    newPasswordRepeat: "Yeni şifre (tekrar)",
    saving: "Kaydediliyor",
    savePassword: "Şifreyi kaydet",
    invalidLinkTitle: "Bağlantı geçersiz",
    invalidLinkSubtitle: "Şifre yenileme bağlantısı eksik veya bozuk.",
    resetLinkInfo:
      "Yenileme bağlantıları 1 saat geçerlidir ve yalnızca bir kez kullanılabilir. Yeni bir bağlantı isteyebilirsiniz.",
    requestNewLink: "Yeni bağlantı iste",
    linkSentTitle: "Bağlantı gönderildi",
    resetLinkSentInfo:
      "Bağlantı 1 saat geçerlidir ve yalnızca bir kez kullanılabilir. E-posta gelmediyse spam klasörünü kontrol et.",
    forgotSubtitle: "Hesabının e-posta adresini gir. Yenileme bağlantısı gönderilecek.",
    sendResetLink: "Yenileme bağlantısı gönder",
  },

  validation: {
    fullNameTooLong: "Ad soyad çok uzun.",
    fullNameTooShort: "Ad soyad en az 2 karakter olmalı.",
    fullNameInvalid: "Ad soyad yalnızca harf ve boşluk içerebilir.",
    kvkkRequired: "Aydınlatma metnini onaylamanız gerekiyor.",
    emailTooLong: "E-posta adresi çok uzun.",
    emailInvalid: "Geçerli bir e-posta adresi girin.",
    phoneInvalid: "Geçerli bir cep telefonu numarası girin.",
    passwordRequired: "Şifrenizi girin.",
    passwordTooLong: "Şifre çok uzun.",
    passwordMin: (n: number) => `Şifre en az ${n} karakter olmalı.`,
    addressTitleRequired: "Adres başlığı girin.",
    cityRequired: "İl girin.",
    districtRequired: "İlçe girin.",
    addressTooShort: "Adres çok kısa.",
    addressTooLong: "Adres çok uzun.",
    postalCodeInvalid: "Posta kodu 5 haneli olmalı.",
    postalCodeInvalidIntl: "Posta kodu geçersiz.",
    countryRequired: "Ülke seçin.",
    nameRequired: "Adınızı yazın.",
    subjectTooShort: "Konu en az 3 karakter olmalı.",
    subjectTooLong: "Konu çok uzun.",
    messageTooShort: "Mesajınız çok kısa.",
    messageTooLong: "Mesaj en fazla 3000 karakter olabilir.",
  },

  account: {
    accountLabel: "Hesap",
    menu: "Hesap menüsü",
    nav: {
      overview: "Genel bakış",
      orders: "Siparişlerim",
      addresses: "Adreslerim",
      favorites: "Favorilerim",
      security: "Güvenlik",
      notifications: "Bildirim tercihleri",
      privacy: "Gizlilik",
    },
    helpContact: "Yardım & iletişim",
    logout: "Çıkış yap",
    greeting: (name: string) => `Merhaba ${name}`,
    totalOrders: "Toplam sipariş",
    favoriteProducts: "Favori ürün",
    savedAddresses: "Kayıtlı adres",
    manageAddresses: "Adreslerimi yönet",
    lastOrder: "Son siparişim",
    seeAll: "Tümünü gör",
    andMore: (n: number) => `ve ${n} ürün daha`,
    noOrders: "Henüz siparişiniz yok.",
    startShopping: "Alışverişe başla",
    quickAccess: "Hızlı erişim",
    securityDesc: "Şifre, iki adımlı doğrulama, oturumlar",
    addressesDesc: "Teslimat adreslerini yönet",
    notificationsDesc: "E-posta ve SMS izinleri",
    help: "Yardım",
    helpDesc: "Sorularınız için bize ulaşın",
    orderCount: (n: number) => `${n} sipariş`,
    details: "Detay",
    orderDetail: "Sipariş detayı",
    orderStatus: "Sipariş durumu",
    payment: "Ödeme",
    invoice: "Fatura",
    download: "indir",
    noFavorites: "Henüz favori ürününüz yok.",
    noFavoritesHint: "Ürün sayfalarındaki kalp ikonuna dokunarak ekleyebilirsiniz.",
  },

  accountMsg: {
    addressSaved: "Adres kaydedildi.",
    addressNotFound: "Adres bulunamadı.",
    addressUpdated: "Adres güncellendi.",
    addressDeleted: "Adres silindi.",
    defaultAddressUpdated: "Varsayılan adres güncellendi.",
    maxAddresses: (n: number) => `En fazla ${n} adres kaydedebilirsiniz.`,
    favoriteAdded: "Favorilere eklendi.",
    favoriteRemoved: "Favorilerden çıkarıldı.",
    maxFavorites: (n: number) => `En fazla ${n} ürün favorilere eklenebilir.`,
    productNotFound: "Ürün bulunamadı.",
    stockAlertSet: "Ürün stoğa girdiğinde size haber vereceğiz.",
    stockAlertCancelled: "Bildirim iptal edildi.",
    maxStockAlerts: (n: number) => `En fazla ${n} ürün için bildirim kurabilirsiniz.`,
  },

  securityMsg: {
    verified: "Doğrulandı.",
    currentPasswordWrong: "Mevcut şifreniz hatalı.",
    samePassword: "Yeni şifre mevcut şifrenizle aynı olamaz.",
    passwordUpdated: "Şifreniz güncellendi.",
    sessionNotFound: "Oturum bulunamadı.",
    sessionRevoked: "Oturum kapatıldı.",
    sessionsRevoked: (n: number) => `${n} oturum kapatıldı.`,
    emailChangeSent:
      "Doğrulama bağlantısı yeni adrese gönderildi. Bağlantıya tıkladığınızda değişiklik tamamlanır.",
    sameEmail: "Bu adres zaten hesabınızda kayıtlı.",
    linkExpired: "Bağlantı geçersiz veya süresi dolmuş.",
    emailUpdated:
      "E-posta adresiniz güncellendi. Güvenlik nedeniyle tüm oturumlarınız kapatıldı; yeni adresinizle giriş yapabilirsiniz.",
  },

  privacyMsg: {
    exportLimit: "Bu ay için veri indirme hakkınız doldu.",
    exportReady:
      "Verileriniz hazırlandı. İndirme bağlantısı 15 dakika geçerlidir; süre dolunca çalışmaz.",
    adminCannotDelete:
      "Yönetici hesapları bu ekrandan silinemez. Lütfen sistem yöneticisiyle iletişime geçin.",
    activeOrders: (n: number) =>
      `Devam eden ${n} siparişiniz var. Siparişleriniz tamamlandıktan sonra tekrar deneyin.`,
    preferencesSaved: "Tercihleriniz kaydedildi.",
  },

  security: {
    changePassword: "Şifre değiştir",
    currentPassword: "Mevcut şifre",
    signOutOthers: "Diğer cihazlardaki oturumları kapat",
    updating: "Güncelleniyor",
    updatePassword: "Şifreyi güncelle",
    emailChangeNotice:
      "Bağlantıya tıklayana kadar mevcut adresiniz geçerli kalır. Değişikliği siz yapmadıysanız hemen şifrenizi değiştirin.",
    changeEmail: "E-posta adresimi değiştir",
    verifyIdentity: "Kimliğinizi doğrulayın",
    verifyIdentityEmail:
      "E-posta adresi değişikliği kritik bir işlemdir. Devam etmek için şifrenizi girin.",
    newEmail: "Yeni e-posta adresi",
    newEmailPlaceholder: "yeni@eposta.com",
    newEmailHint: "Bu adrese bir doğrulama bağlantısı göndereceğiz.",
    sendVerification: "Doğrulama gönder",
    activeSessions: "Aktif oturumlar",
    activeSessionsIntro:
      "Hesabınıza giriş yapılmış cihazlar. Tanımadığınız bir kayıt görürseniz oturumu kapatıp şifrenizi değiştirin.",
    unknownDevice: "Bilinmeyen cihaz",
    thisDevice: "Bu cihaz",
    lastActive: "Son erişim",
    willSignOut: (n: number) => `${n} oturum kapatılacak. Bu cihazdaki oturumunuz açık kalır.`,
    signingOut: "Kapatılıyor",
    yesSignOut: "Evet, kapat",
    signOutAllOthers: "Tüm diğer oturumları kapat",
    enabled: "Etkin",
    disabled: "Kapalı",
    preparing: "Hazırlanıyor",
    setUp: "Kur",
    twoFactorOnInfo:
      "Girişlerde doğrulama uygulamanızdaki kod istenir. Telefonunuza erişemezseniz yedek kodlarınızı kullanabilirsiniz.",
    backupCodesLeft: (n: number) => `${n} yedek kod kaldı`,
    backupCodesLow:
      "Kodlarınız azalıyor. Tükenirse ve telefonunuza erişemezseniz hesabınıza giremezsiniz.",
    regenerateBackupCodes: "Yedek kodları yenile",
    setupStep1: "1. Google Authenticator veya benzeri bir uygulama açın.",
    setupStep2: "2. Aşağıdaki kodu okutun veya anahtarı elle girin.",
    setupStep3: "3. Uygulamadaki 6 haneli kodu aşağıya yazın.",
    qrAlt: "Doğrulama uygulaması için QR kod",
    qrFailed: "QR kod gösterilemedi.",
    enterKeyManually: "Kurulum anahtarını elle girin.",
    setupKey: "Kurulum anahtarı",
    activate: "Etkinleştir",
    yourBackupCodes: "Yedek kodlarınız",
    backupOnceBefore: "Bu kodlar ",
    backupOnceStrong: "yalnızca bir kez",
    backupOnceAfter:
      " gösterilir. Güvenli bir yere kaydedin — telefonunuza erişemediğinizde hesabınıza girmenin tek yolu bunlar.",
    copy: "Kopyala",
    download: "İndir",
    savedBackupCodes: "Yedek kodlarımı güvenli bir yere kaydettim.",
    finish: "Tamamla",
    backupFileTitle: "TELIF_ETICARET — Yedek Kodlar",
    backupFileKeep: "Bu kodları güvenli bir yerde saklayın.",
    backupFileOnce: "Her kod YALNIZCA BİR KEZ kullanılabilir.",
    disableWarning: "İki adımlı doğrulamayı kapatırsanız hesabınız yalnızca şifrenizle korunur.",
    yourPassword: "Şifreniz",
    generating: "Üretiliyor",
    generateNewCodes: "Yeni kodlar üret",
    regenerateInfo: "Yeni 10 yedek kod üretilir.",
    regenerateWarning: "Eski kodlarınız geçersiz olur.",
  },

  privacy: {
    intro: "KVKK kapsamındaki haklarınızı buradan kullanabilirsiniz. Verilerinizi nasıl işlediğimizi",
    introLink: "aydınlatma metninde",
    introAfter: " bulabilirsiniz.",
    exportTitle: "Verilerimi indir",
    exportIntro:
      "Hesabınıza ait kişisel verileri makine tarafından okunabilir bir dosya olarak indirebilirsiniz: hesap bilgileri, adresler, siparişler, favoriler ve izin kayıtları.",
    downloadFile: "Dosyayı indir",
    exportStepUp:
      "Bu işlem tüm kişisel verilerinizi tek dosyada toplar. Devam etmek için şifrenizi girin.",
    exportLimitInfo: "İndirme bağlantısı 15 dakika geçerlidir. Ayda en fazla 2 kez talep oluşturabilirsiniz.",
    deleteTitle: "Hesabımı sil",
    deleteIntro:
      "Hesabınız silindiğinde adınız, e-posta adresiniz, telefonunuz, adresleriniz ve favorileriniz kaldırılır. Bu işlem",
    irreversible: "geri alınamaz",
    legalRetention:
      "Yasal yükümlülük gereği sipariş ve fatura kayıtları saklanmaya devam eder, ancak bu kayıtlar kimliğinizle ilişkilendirilemez hale gelir.",
    wantToDelete: "Hesabımı silmek istiyorum",
    deleteStepUp: "Hesap silme geri alınamaz bir işlemdir. Devam etmek için şifrenizi girin.",
    confirmPhrase: "HESABIMI SIL",
    typeToConfirm: (phrase: string) => `Onaylamak için "${phrase}" yazın`,
    deleting: "Siliniyor",
    deletePermanently: "Hesabımı kalıcı olarak sil",
  },

  address: {
    none: "Kayıtlı adresiniz bulunmuyor.",
    confirmDelete: "Bu adresi silmek istediğinize emin misiniz?",
    yesDelete: "Evet, sil",
    edit: "Düzenle",
    makeDefault: "Varsayılan yap",
    delete: "Sil",
    editTitle: "Adresi düzenle",
    newTitle: "Yeni adres",
    title: "Adres başlığı",
    titlePlaceholder: "Ev, İş",
    country: "Ülke",
    city: "İl / Şehir",
    district: "İlçe / Bölge",
    neighborhood: "Mahalle",
    fullAddress: "Açık adres",
    postalCode: "Posta kodu",
    setDefault: "Varsayılan adresim olsun",
    save: "Kaydet",
  },

  orderRequest: {
    cancelTitle: "İptal talebi",
    refundTitle: "İade talebi",
    cancelCreate: "İptal talebi oluştur",
    refundCreate: "İade talebi oluştur",
    cancelIntro: "Siparişiniz henüz kargoya verilmedi. İptal talebi oluşturabilirsiniz.",
    refundIntro: "Siparişinizle ilgili bir sorun varsa iade talebi oluşturabilirsiniz.",
    reason: "Sebep",
    cancelPlaceholder: "Siparişi neden iptal etmek istiyorsunuz?",
    refundPlaceholder: "Ürünle ilgili yaşadığınız sorunu kısaca yazın.",
    minChars: "En az 5 karakter.",
    submit: "Talebi gönder",
  },

  consent: {
    intro:
      "Kampanya, indirim ve yeni ürün duyurularını hangi kanallardan almak istediğinizi seçebilirsiniz. Tercihlerinizi istediğiniz zaman değiştirebilirsiniz.",
    lastUpdated: "Son güncelleme: ",
    transactionalNote:
      "Sipariş durumu, ödeme ve güvenlik bildirimleri bu tercihlerden bağımsız olarak gönderilir. Bunlar ticari ileti değil, hesabınızla ilgili zorunlu bilgilendirmelerdir.",
  },

  contact: {
    metaDescription:
      "(Telif)-ETicaret-Sitesi ile iletişime geçin. Sipariş, ürün ve iş birliği talepleriniz için bize yazın.",
    intro:
      "Sipariş, ürün veya iş birliği konularında bize yazabilirsiniz. Mesajlarınıza en geç bir iş günü içinde dönüş yapıyoruz.",
    address: "Adres",
    faq: "Sık sorulanlar",
    name: "Adınız",
    subject: "Konu",
    subjectPlaceholder: "Sipariş, ürün veya başka bir konu",
    message: "Mesajınız",
    messagePlaceholder: "Size nasıl yardımcı olabiliriz?",
    send: "Mesajı gönder",
    maxChars: "En fazla 3000 karakter.",
    privacyNote: "Gönderdiğiniz bilgiler yalnızca talebinizi yanıtlamak için kullanılır.",
    tooManyMessages: "Çok fazla mesaj gönderdiniz. Lütfen bir süre sonra tekrar deneyin.",
    unavailable: "Mesajınız şu anda iletilemiyor. Lütfen telefonla ulaşın.",
    sendFailed: "Mesajınız iletilemedi. Lütfen daha sonra tekrar deneyin.",
    sent: "Mesajınız alındı. En kısa sürede dönüş yapacağız.",
  },

  atelier: {
    brand: "ATÖLYE",
    metaTitle: "Atölye — Kendi Nargileni Tasarla",
    metaDescription: "Şişe, lüle, marpuç ve serş seçerek kendi nargilenizi oluşturun.",
    heading: "Nargileni Tasarla",
    intro: "Dört parçayı seçin, şemada birleşsin. Beğendiğinizde sepete ekleyin.",
    tagline: "Senin tasarımın, bizim işçiliğimiz.",
    parts: {
      SISE: "ŞİŞE",
      LULE: "LÜLE",
      MARPUC: "MARPUÇ",
      SER: "SER",
    },
    selectAll: "Sepete eklemek için dört parçayı da seçin.",
    partUnavailable: (name: string) => `${name} şu anda satışta değil. Farklı bir parça seçin.`,
    added: "Tasarımınız sepete eklendi.",
    selectedCount: (n: number) => `${n} / 4 parça seçildi`,
    goToCart: "Sepete git",
    noOptions: "Bu parça için henüz seçenek eklenmemiş.",
    schemaAlt: "Nargile şeması",
    emptySchema: "Soldaki bölümlerden parça seçin. Seçtiğiniz parçalar şemada yerine oturacak.",
  },

  errorPages: {
    notFoundTitle: "Sayfa bulunamadı",
    notFoundText:
      "Aradığınız sayfa taşınmış veya kaldırılmış olabilir. Adresi kontrol edin ya da ana sayfadan devam edin.",
    errorTitle: "Bir şeyler ters gitti",
    errorText:
      "Beklenmedik bir hata oluştu. Sayfayı yenilemeyi deneyin; sorun devam ederse bizimle iletişime geçin.",
    errorCode: (code: string) => `Hata kodu: ${code}`,
  },

  legal: {
    turkishOnlyNotice:
      "Bu yasal metin yalnızca Türkçe yayımlanmaktadır; bağlayıcı olan Türkçe metindir.",
    translationNotice:
      "Bu metnin başka dillerdeki sürümleri bilgilendirme amaçlıdır; farklılık hâlinde Türkçe metin esas alınır.",
  },

  pages: {
    about: {
      title: "Hakkımızda",
      subtitle: "Nargile kültürünü ustalıkla, sabırla ve özenle sürdürüyoruz.",
      metaDescription:
        "(Telif)-ETicaret-Sitesi; premium nargile takımları, geleneksel gövdeler, aksesuarlar ve işletme ekipmanlarını tek çatı altında toplayan bir markadır.",
    },
    shipping: {
      title: "Kargo & Teslimat",
      subtitle: "Siparişinizin size ulaşana kadar geçtiği aşamalar ve kargo koşulları.",
      metaDescription: "(Telif)-ETicaret-Sitesi kargo ücretleri, teslimat süreleri ve takip bilgileri.",
    },
    returns: {
      title: "İade & Değişim",
      subtitle: "Aldığınız ürün beklentinizi karşılamadıysa iade edebilirsiniz.",
      metaDescription: "(Telif)-ETicaret-Sitesi cayma hakkı, iade koşulları ve değişim süreci hakkında bilgi.",
    },
    seller: {
      title: "Satıcı Bilgileri",
      subtitle: "Bu sitede yapılan satışlar aşağıdaki firma tarafından gerçekleştirilir.",
      metaDescription:
        "(Telif)-ETicaret-Sitesi'i işleten firmanın unvanı, adresi, vergi ve MERSİS bilgileri ile iletişim kanalları.",
      companyTitle: "Firma unvanı",
      mersis: "MERSİS numarası",
      updatingBefore: "Kurumsal bilgiler güncelleniyor. Bu süreçte satıcıya",
      updatingLink: "iletişim sayfasından",
      updatingAfter: " ulaşabilirsiniz.",
      etbisTitle: "ETBİS kaydı",
      etbisText:
        "Firmamız, Ticaret Bakanlığı Elektronik Ticaret Bilgi Sistemi (ETBİS) kapsamında kayıtlıdır. Kaydı",
      etbisLink: "buradan doğrulayabilirsiniz",
      etbisAfter: ".",
      bankTitle: "Havale / EFT bilgileri",
      bankNote:
        "Havale ile ödeme yapacaksanız açıklama alanına sipariş numaranızı yazmayı unutmayın.",
      related: "İlgili sayfalar",
    },
    privacy: {
      title: "Gizlilik Politikası",
      subtitle: "Verilerinizi nasıl koruduğumuz ve neden bu şekilde çalıştığımız.",
      metaDescription:
        "(Telif)-ETicaret-Sitesi olarak kişisel verilerinizi nasıl koruduğumuz, hangi bilgileri topladığımız ve güvenlik yaklaşımımız.",
    },
    kvkk: {
      title: "KVKK Aydınlatma Metni",
      subtitle: "6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında bilgilendirme.",
      metaDescription:
        "Kişisel verilerinizi hangi amaçla işlediğimiz, ne kadar sakladığımız ve haklarınız.",
    },
    distanceSales: {
      title: "Mesafeli Satış Sözleşmesi",
      subtitle: "Siparişinizi onaylamadan önce bu sözleşmeyi okumanız gerekir.",
      metaDescription: "(Telif)-ETicaret-Sitesi üzerinden verilen siparişlere uygulanan mesafeli satış sözleşmesi.",
    },
    cookies: {
      title: "Çerez Politikası",
      subtitle: "Sitemizde kullanılan çerezler ve tercihlerinizi yönetme yöntemleri.",
      metaDescription:
        "Sitemizde hangi çerezleri kullandığımız ve tercihlerinizi nasıl yönetebileceğiniz.",
    },
  },

  popup: {
    close: "Pencereyi kapat",
  },
};

/**
 * Metinler `string`'e genisletilir — `as const` literal tipi
 * ("My account" !== "Hesabım") diger dilleri reddederdi.
 * Anahtar yapisi ve fonksiyon imzalari AYNEN korunur; eksik
 * anahtar yine derleme hatasidir.
 */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => string
    ? (...args: A) => string
    : { [K in keyof T]: Widen<T[K]> };

export type Dictionary = Widen<typeof tr>;

export default tr as Dictionary;
