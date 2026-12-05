import type { LegalLocale } from "../registry";

// ============================================================
//  GIZLILIK POLITIKASI (varsayilan metin)
//
//  KVKK aydinlatma metninden FARKLI bir belge: aydinlatma
//  metni yasal bildirimdir, bu ise sitenin gizlilik
//  yaklasimini butun olarak anlatir.
// ============================================================

const tr = `## Yaklaşımımız

Kişisel veriyi bir varlık değil, bir **sorumluluk** olarak görüyoruz. Bu yüzden temel ilkemiz basit: **ihtiyacımız olmayan veriyi toplamıyoruz.**

Sipariş için adresinize ihtiyacımız var, doğum tarihinize yok. Faturalandırma için vergi bilgisi gerekiyor, meslek bilgisi gerekmiyor. Formlarımızda sorulan her alanın somut bir karşılığı var.

## Topladığımız veriler

### Zorunlu bilgiler

- **Hesap:** Ad soyad, e-posta, telefon. Siparişinizi size ulaştırmak ve sizinle iletişim kurmak için.
- **Teslimat:** Adres bilgileri. Kargo firmasıyla yalnızca teslimat için paylaşılır.
- **Fatura:** Mevzuat gereği zorunlu alanlar.

### İsteğe bağlı bilgiler

- Favori ürünler ve stok bildirimi tercihleri.
- Pazarlama izinleri — varsayılan olarak kapalıdır.

### Otomatik toplanan veriler

IP adresi, tarayıcı bilgisi ve oturum kayıtları. Bunlar hesabınızı korumak için tutulur: giriş denemelerini izlemek, şüpheli erişimi tespit etmek ve size aktif oturumlarınızı gösterebilmek için.

## Toplamadığımız veriler

Bunları bilmiyoruz ve bilmek de istemiyoruz:

- **Kart numaranız.** Ödeme iyzico altyapısında alınır. Bizde yalnızca kart markası ve son dört hane bulunur — siparişinizi tanımanız için.
- **Şifreniz.** Geri döndürülemez şekilde özetlenir. Biz de dâhil kimse göremez; unutursanız yenisini oluşturursunuz.
- **Konum, kişi listesi, cihaz dosyaları.** Bu izinleri hiç istemiyoruz.

## Veri paylaşımı

Verilerinizi **satmıyoruz** ve pazarlama amacıyla üçüncü kişilere **devretmiyoruz**. Paylaşım yalnızca hizmetin yürütülmesi için gerekli olduğunda ve sadece gereken kadar yapılır:

- **iyzico:** Ödeme işlemi için. Sipariş tutarı ve faturalandırma bilgileri.
- **Kargo firması:** Teslimat için ad, adres, telefon. Sipariş içeriği paylaşılmaz.
- **E-posta ve SMS sağlayıcıları:** Bildirimlerin iletilmesi için.
- **Yetkili makamlar:** Mevzuattan doğan talepler hâlinde.

## Güvenlik önlemlerimiz

Güvenliği sonradan eklenen bir katman değil, sistemin temeli olarak kurduk. Uyguladığımız başlıca önlemler:

### Hesap güvenliği

- Şifreler geri döndürülemez şekilde özetlenir (bcrypt).
- İki adımlı doğrulama seçeneği sunulur; yönetici hesaplarında zorunludur.
- Beş başarısız giriş denemesinden sonra hesap geçici olarak kilitlenir.
- Aktif oturumlarınızı görebilir, tanımadığınız cihazı uzaktan kapatabilirsiniz.
- Şifre değişiminde diğer oturumlar varsayılan olarak kapatılır.
- Kritik işlemlerde (e-posta değiştirme, hesap silme, veri indirme) şifreniz yeniden sorulur.

### Sistem güvenliği

- Tüm trafik şifreli (HTTPS) taşınır.
- Ödemeler 3D Secure ile alınır ve sunucu tarafında doğrulanır.
- Yönetici işlemleri değiştirilemez kayıtlarda tutulur; silinemez.
- Güvenlik kayıtlarına şifre, kart bilgisi veya oturum anahtarı **hiçbir koşulda** yazılmaz.

## Çerezler

Zorunlu olmayan hiçbir çerez, siz onay vermeden yüklenmez. Ayrıntılar [çerez politikamızda](/cerez-politikasi).

## Haklarınız

Verilerinize erişme, düzeltme ve silme haklarınız var. İki hakkı doğrudan hesabınızdan kullanabilirsiniz:

- **Verilerimi indir:** Tüm kişisel verileriniz makine tarafından okunabilir bir dosya olarak. Bağlantı 15 dakika geçerlidir.
- **Hesabımı sil:** Kişisel bilgileriniz kaldırılır. Vergi mevzuatı gereği sipariş ve fatura kayıtları saklanır ancak kimliğinizle ilişkilendirilemez hâle gelir.

Bu işlemler [hesap gizlilik sayfasından](/hesabim/gizlilik) yapılabilir. Yasal dayanaklar ve ayrıntılı bilgi için [KVKK aydınlatma metnine](/kvkk) bakabilirsiniz.

## Çocukların gizliliği

Sitemiz 18 yaş altındaki kişilere yönelik değildir ve bu yaş grubundan bilerek veri toplamayız.

## Politika değişiklikleri

Bu politikada değişiklik yaptığımızda sayfanın üst kısmındaki tarih güncellenir. Önemli değişikliklerde kayıtlı kullanıcılarımızı e-posta ile bilgilendiririz.

## İletişim

Gizlilikle ilgili sorularınız için [iletişim sayfamızdan](/iletisim) bize ulaşabilirsiniz.

E-posta: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})
`;

const en = `## Our approach

We see personal data not as an asset but as a **responsibility**. That is why our core principle is simple: **we do not collect data we do not need.**

We need your address for an order, not your date of birth. Invoicing requires tax details, not your occupation. Every field in our forms has a concrete purpose.

## Data we collect

### Required information

- **Account:** Full name, email, phone. To deliver your order and to contact you.
- **Delivery:** Address details. Shared with the shipping company for delivery only.
- **Invoice:** Fields required by law.

### Optional information

- Favourite products and back-in-stock notification preferences.
- Marketing consents — off by default.

### Automatically collected data

IP address, browser information and session records. These are kept to protect your account: to monitor login attempts, detect suspicious access and show you your active sessions.

## Data we do not collect

We do not know these and do not want to:

- **Your card number.** Payments are taken on the iyzico infrastructure. We only have the card brand and the last four digits — so you can recognise your order.
- **Your password.** It is hashed irreversibly. No one, including us, can see it; if you forget it, you create a new one.
- **Location, contacts, device files.** We never ask for these permissions.

## Data sharing

We **do not sell** your data and **do not transfer** it to third parties for marketing. Data is shared only when necessary to provide the service, and only as much as needed:

- **iyzico:** For payment. Order amount and billing details.
- **Shipping company:** Name, address, phone for delivery. Order contents are not shared.
- **Email and SMS providers:** To deliver notifications.
- **Competent authorities:** When required by law.

## Our security measures

We built security as the foundation of the system, not as a layer added later. Our main measures:

### Account security

- Passwords are hashed irreversibly (bcrypt).
- Two-step verification is offered; it is mandatory for administrator accounts.
- After five failed login attempts the account is temporarily locked.
- You can see your active sessions and remotely close a device you do not recognise.
- Other sessions are closed by default when you change your password.
- Your password is asked again for critical operations (changing email, deleting the account, downloading data).

### System security

- All traffic is encrypted (HTTPS).
- Payments are taken with 3D Secure and verified on the server.
- Administrator actions are kept in immutable records; they cannot be deleted.
- Passwords, card details or session keys are **never** written to security logs.

## Cookies

No non-essential cookie is loaded without your consent. Details are in our [cookie policy](/cerez-politikasi).

## Your rights

You have the right to access, correct and delete your data. Two rights can be used directly from your account:

- **Download my data:** All your personal data as a machine-readable file. The link is valid for 15 minutes.
- **Delete my account:** Your personal information is removed. Order and invoice records are kept as required by tax law, but can no longer be linked to your identity.

These can be done on the [account privacy page](/hesabim/gizlilik). For the legal grounds and more details, see the [KVKK information notice](/kvkk).

## Children's privacy

Our site is not intended for people under 18, and we do not knowingly collect data from this age group.

## Policy changes

When we change this policy, the date at the top of the page is updated. For significant changes we notify registered users by email.

## Contact

For privacy questions, you can reach us via our [contact page](/iletisim).

Email: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})
`;

const ru = `## Наш подход

Мы рассматриваем персональные данные не как актив, а как **ответственность**. Поэтому наш главный принцип прост: **мы не собираем данные, которые нам не нужны.**

Для заказа нам нужен ваш адрес, но не дата рождения. Для выставления счёта нужны налоговые данные, но не профессия. У каждого поля в наших формах есть конкретная цель.

## Какие данные мы собираем

### Обязательные данные

- **Аккаунт:** имя и фамилия, почта, телефон — чтобы доставить заказ и связаться с вами.
- **Доставка:** адрес. Передаётся службе доставки только для доставки.
- **Счёт:** поля, обязательные по закону.

### Необязательные данные

- Избранные товары и настройки уведомлений о поступлении.
- Маркетинговые согласия — по умолчанию выключены.

### Автоматически собираемые данные

IP-адрес, сведения о браузере и записи сессий. Они хранятся для защиты аккаунта: для контроля попыток входа, выявления подозрительного доступа и отображения активных сессий.

## Какие данные мы не собираем

Мы этого не знаем и не хотим знать:

- **Номер вашей карты.** Оплата принимается на платформе iyzico. У нас есть только платёжная система карты и последние четыре цифры — чтобы вы узнали свой заказ.
- **Ваш пароль.** Он хешируется необратимо. Никто, включая нас, его не видит; если вы его забудете, создадите новый.
- **Геолокацию, контакты, файлы устройства.** Мы никогда не запрашиваем такие разрешения.

## Передача данных

Мы **не продаём** ваши данные и **не передаём** их третьим лицам в маркетинговых целях. Данные передаются только когда это необходимо для оказания услуги и только в нужном объёме:

- **iyzico:** для оплаты. Сумма заказа и платёжные данные.
- **Служба доставки:** имя, адрес, телефон для доставки. Состав заказа не передаётся.
- **Почтовые и SMS-сервисы:** для отправки уведомлений.
- **Уполномоченные органы:** в случаях, предусмотренных законом.

## Меры безопасности

Безопасность заложена в основу системы, а не добавлена позже. Основные меры:

### Безопасность аккаунта

- Пароли хешируются необратимо (bcrypt).
- Доступна двухэтапная проверка; для администраторов она обязательна.
- После пяти неудачных попыток входа аккаунт временно блокируется.
- Вы видите активные сессии и можете удалённо завершить сессию на незнакомом устройстве.
- При смене пароля другие сессии по умолчанию завершаются.
- Для важных действий (смена почты, удаление аккаунта, скачивание данных) пароль запрашивается повторно.

### Безопасность системы

- Весь трафик зашифрован (HTTPS).
- Платежи проходят с 3D Secure и проверяются на сервере.
- Действия администраторов фиксируются в неизменяемых журналах; удалить их нельзя.
- Пароли, данные карт и ключи сессий **ни при каких условиях** не записываются в журналы безопасности.

## Файлы cookie

Ни один необязательный файл cookie не загружается без вашего согласия. Подробности — в [политике cookie](/cerez-politikasi).

## Ваши права

Вы вправе получить доступ к своим данным, исправить и удалить их. Два права доступны прямо в аккаунте:

- **Скачать мои данные:** все ваши персональные данные в машиночитаемом файле. Ссылка действует 15 минут.
- **Удалить аккаунт:** ваши персональные данные удаляются. Записи о заказах и счетах хранятся по требованию налогового законодательства, но больше не связаны с вашей личностью.

Это можно сделать на [странице конфиденциальности аккаунта](/hesabim/gizlilik). Правовые основания и подробности — в [уведомлении KVKK](/kvkk).

## Конфиденциальность детей

Наш сайт не предназначен для лиц младше 18 лет, и мы сознательно не собираем данные этой возрастной группы.

## Изменения политики

При изменении этой политики дата в верхней части страницы обновляется. О существенных изменениях мы сообщаем зарегистрированным пользователям по почте.

## Контакты

С вопросами о конфиденциальности обращайтесь через [страницу контактов](/iletisim).

Почта: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})
`;

const ar = `## نهجنا

نرى البيانات الشخصية **مسؤولية** لا أصلًا. لذلك مبدؤنا الأساسي بسيط: **لا نجمع بيانات لا نحتاج إليها.**

نحتاج إلى عنوانك من أجل الطلب، لا إلى تاريخ ميلادك. وتتطلب الفوترة بيانات ضريبية، لا معلومات عن مهنتك. لكل حقل في نماذجنا غرض محدد.

## البيانات التي نجمعها

### البيانات الإلزامية

- **الحساب:** الاسم الكامل، البريد الإلكتروني، الهاتف. لإيصال طلبك والتواصل معك.
- **التوصيل:** بيانات العنوان. تُشارك مع شركة الشحن لغرض التوصيل فقط.
- **الفاتورة:** الحقول التي يفرضها القانون.

### البيانات الاختيارية

- المنتجات المفضلة وتفضيلات إشعار توفر المخزون.
- موافقات التسويق — معطّلة افتراضيًا.

### البيانات التي تُجمع تلقائيًا

عنوان IP ومعلومات المتصفح وسجلات الجلسات. نحتفظ بها لحماية حسابك: لمراقبة محاولات الدخول، ورصد الوصول المريب، وعرض جلساتك النشطة.

## البيانات التي لا نجمعها

لا نعرفها ولا نريد معرفتها:

- **رقم بطاقتك.** يتم الدفع عبر منصة iyzico. لدينا فقط نوع البطاقة وآخر أربعة أرقام — لتتعرّف على طلبك.
- **كلمة المرور.** تُشفَّر بطريقة لا يمكن عكسها. لا يراها أحد، بما في ذلك نحن؛ وإذا نسيتها تنشئ كلمة جديدة.
- **الموقع وجهات الاتصال وملفات الجهاز.** لا نطلب هذه الأذونات أبدًا.

## مشاركة البيانات

**لا نبيع** بياناتك و**لا ننقلها** إلى أطراف ثالثة لأغراض تسويقية. تتم المشاركة فقط عند الضرورة لتقديم الخدمة وبالقدر اللازم:

- **iyzico:** لعملية الدفع. قيمة الطلب وبيانات الفوترة.
- **شركة الشحن:** الاسم والعنوان والهاتف للتوصيل. لا يُشارك محتوى الطلب.
- **مزودو البريد الإلكتروني والرسائل النصية:** لإرسال الإشعارات.
- **الجهات المختصة:** عند وجود طلب قانوني.

## تدابيرنا الأمنية

بنينا الأمان أساسًا للنظام، لا طبقة مضافة لاحقًا. أبرز التدابير:

### أمان الحساب

- تُشفَّر كلمات المرور بطريقة لا يمكن عكسها (bcrypt).
- يتوفر التحقق بخطوتين، وهو إلزامي لحسابات المسؤولين.
- يُقفل الحساب مؤقتًا بعد خمس محاولات دخول فاشلة.
- يمكنك رؤية جلساتك النشطة وإغلاق جلسة جهاز لا تعرفه عن بُعد.
- عند تغيير كلمة المرور تُغلق الجلسات الأخرى افتراضيًا.
- تُطلب كلمة المرور مجددًا عند العمليات الحساسة (تغيير البريد، حذف الحساب، تنزيل البيانات).

### أمان النظام

- كل حركة البيانات مشفّرة (HTTPS).
- تتم المدفوعات بتقنية 3D Secure ويُتحقق منها على الخادم.
- تُحفظ عمليات المسؤولين في سجلات غير قابلة للتعديل ولا يمكن حذفها.
- لا تُكتب كلمات المرور أو بيانات البطاقات أو مفاتيح الجلسات في سجلات الأمان **تحت أي ظرف**.

## ملفات تعريف الارتباط

لا يُحمَّل أي ملف تعريف ارتباط غير ضروري دون موافقتك. التفاصيل في [سياسة ملفات تعريف الارتباط](/cerez-politikasi).

## حقوقك

لك الحق في الوصول إلى بياناتك وتصحيحها وحذفها. يمكنك ممارسة حقّين مباشرة من حسابك:

- **تنزيل بياناتي:** جميع بياناتك الشخصية في ملف قابل للقراءة آليًا. الرابط صالح لمدة 15 دقيقة.
- **حذف حسابي:** تُزال معلوماتك الشخصية. تُحفظ سجلات الطلبات والفواتير وفق التشريعات الضريبية دون إمكانية ربطها بهويتك.

يمكن القيام بذلك من [صفحة خصوصية الحساب](/hesabim/gizlilik). للاطلاع على الأسس القانونية والتفاصيل راجع [إشعار KVKK](/kvkk).

## خصوصية الأطفال

موقعنا غير موجّه لمن هم دون 18 عامًا، ولا نجمع بيانات هذه الفئة العمرية عن علم.

## تغييرات السياسة

عند تعديل هذه السياسة يُحدَّث التاريخ أعلى الصفحة. وفي التغييرات المهمة نُبلغ المستخدمين المسجلين بالبريد الإلكتروني.

## التواصل

لأسئلة الخصوصية يمكنك التواصل معنا عبر [صفحة التواصل](/iletisim).

البريد الإلكتروني: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})
`;

export const GIZLILIK_DEFAULT: Record<LegalLocale, string> = { tr, en, ru, ar };
