import type { LegalLocale } from "../registry";

// ============================================================
//  KVKK AYDINLATMA METNI — MADDE 7 (varsayilan metin)
//
//  Metin ne topladigimizi ve NEDEN topladigimizi acikca
//  soyler; sistemin GERCEK davranisini yansitir. Panelden
//  duzenlenmis bir surum varsa o gosterilir.
// ============================================================

const tr = `## Veri sorumlusu

Kişisel verileriniz, veri sorumlusu sıfatıyla **{{SIRKET_UNVANI}}** tarafından işlenmektedir.

Kurumsal bilgilerimize [satıcı bilgileri sayfasından](/satici-bilgileri) ulaşabilirsiniz.

## Hangi verileri işliyoruz

### Hesap bilgileri

Ad soyad, e-posta adresi, telefon numarası, şifreniz.

**Şifreniz düz metin olarak saklanmaz.** Geri döndürülemeyen bir yöntemle (bcrypt) özetlenir; biz de dâhil hiç kimse şifrenizi göremez.

### Sipariş ve teslimat bilgileri

Teslimat adresi, fatura bilgileri, sipariş içeriği ve tutarları, kargo takip numarası.

### Ödeme bilgileri

**Kart bilgileriniz sistemimizde saklanmaz.** Ödeme, iyzico altyapısı üzerinden 3D Secure ile alınır. Bizde yalnızca kart markası ve son dört hane tutulur — bunlar siparişinizi tanımanız içindir, ödeme yapmaya yeterli değildir.

### Teknik ve güvenlik verileri

IP adresi, tarayıcı ve cihaz bilgisi, oturum kayıtları, başarısız giriş denemeleri.

Bu veriler hesabınızı korumak için tutulur: hesap ele geçirme girişimlerini tespit etmek, kaba kuvvet saldırılarını engellemek ve size aktif oturumlarınızı gösterebilmek için.

## İşleme amaçları ve hukuki sebepler

- **Sözleşmenin kurulması ve ifası:** Siparişinizi almak, hazırlamak, kargolamak ve teslim etmek. Ödeme işlemlerini yürütmek, iade ve iptal taleplerini karşılamak.
- **Hukuki yükümlülük:** Fatura düzenlemek, vergi ve ticaret mevzuatı gereği belgeleri saklamak, yetkili makamların taleplerini karşılamak.
- **Meşru menfaat:** Hesap güvenliğini sağlamak, dolandırıcılığı önlemek, sistem güvenliğini korumak.
- **Açık rıza:** Kampanya ve tanıtım iletileri göndermek. Bu izin **isteğe bağlıdır** ve istediğiniz zaman geri alınabilir.

## Kimlerle paylaşıyoruz

- **Ödeme kuruluşu (iyzico):** Ödeme işleminin gerçekleştirilmesi için.
- **Kargo firması:** Teslimat için ad, adres ve telefon bilgisi.
- **E-posta ve SMS sağlayıcıları:** Sipariş bildirimlerinin iletilmesi için.
- **Yetkili kamu kurumları:** Mevzuattan doğan talepler hâlinde.

Verileriniz bunun dışında üçüncü kişilerle paylaşılmaz, satılmaz ve pazarlama amacıyla devredilmez.

## Saklama süresi

- **Hesap bilgileri:** Hesabınız aktif olduğu sürece.
- **Sipariş ve fatura kayıtları:** Vergi mevzuatı gereği yasal saklama süresi boyunca.
- **Güvenlik kayıtları:** Olay incelemesi için makul süre.
- **Pazarlama izin kayıtları:** İzin geri alınana kadar, ardından ispat yükümlülüğü süresince.

## Haklarınız

KVKK madde 11 kapsamında şu haklara sahipsiniz:

- Kişisel verilerinizin işlenip işlenmediğini öğrenme
- İşlenmişse buna ilişkin bilgi talep etme
- İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme
- Yurt içinde veya dışında aktarıldığı üçüncü kişileri bilme
- Eksik veya yanlış işlenmişse düzeltilmesini isteme
- Silinmesini veya yok edilmesini isteme
- İşlemeye itiraz etme
- Zarara uğramanız hâlinde tazminat talep etme

## Haklarınızı nasıl kullanırsınız

İki hakkı doğrudan hesabınızdan kullanabilirsiniz: [gizlilik sayfasından](/hesabim/gizlilik) verilerinizi indirebilir veya hesabınızı silebilirsiniz.

**Hesap silme hakkında:** Hesabınız silindiğinde adınız, e-posta adresiniz, telefonunuz, adresleriniz ve favorileriniz kaldırılır. Ancak vergi mevzuatı sipariş ve fatura kayıtlarının saklanmasını zorunlu kılar — bu kayıtlar korunur, fakat kimliğinizle ilişkilendirilemez hâle gelir.

Diğer talepleriniz için [iletişim sayfamızdan](/iletisim) bize yazabilirsiniz. Başvurularınız en geç otuz gün içinde sonuçlandırılır.

Başvuru e-posta adresi: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})

## Veri güvenliği

Verilerinizi korumak için aldığımız başlıca önlemler:

- Tüm bağlantılar şifreli (HTTPS) olarak yapılır.
- Şifreler geri döndürülemez şekilde özetlenir.
- İki adımlı doğrulama seçeneği sunulur; yönetici hesaplarında zorunludur.
- Aktif oturumlarınızı görebilir ve dilediğinizi kapatabilirsiniz.
- Kritik işlemlerde şifreniz yeniden sorulur.
- Yönetici işlemleri değiştirilemez kayıtlarda tutulur.
`;

const en = `## Data controller

Your personal data is processed by **{{SIRKET_UNVANI}}** as the data controller.

Our company details are available on the [seller information page](/satici-bilgileri).

## What data we process

### Account information

Full name, email address, phone number and your password.

**Your password is never stored in plain text.** It is hashed with an irreversible method (bcrypt); no one, including us, can see your password.

### Order and delivery information

Delivery address, billing information, order contents and amounts, shipment tracking number.

### Payment information

**Your card details are not stored in our system.** Payments are taken through the iyzico infrastructure with 3D Secure. We only keep the card brand and the last four digits — these help you recognise your order and are not enough to make a payment.

### Technical and security data

IP address, browser and device information, session records, failed login attempts.

This data is kept to protect your account: to detect account takeover attempts, to block brute-force attacks and to show you your active sessions.

## Purposes and legal grounds

- **Establishing and performing the contract:** Receiving, preparing, shipping and delivering your order. Processing payments and handling return and cancellation requests.
- **Legal obligation:** Issuing invoices, keeping documents as required by tax and commercial law, responding to requests from competent authorities.
- **Legitimate interest:** Keeping accounts secure, preventing fraud, protecting system security.
- **Explicit consent:** Sending campaign and promotional messages. This consent is **optional** and can be withdrawn at any time.

## Who we share it with

- **Payment institution (iyzico):** To carry out the payment.
- **Shipping company:** Name, address and phone number for delivery.
- **Email and SMS providers:** To deliver order notifications.
- **Competent public authorities:** When required by law.

Apart from these, your data is not shared with third parties, not sold and not transferred for marketing purposes.

## Retention period

- **Account information:** As long as your account is active.
- **Order and invoice records:** For the statutory retention period required by tax law.
- **Security records:** For a reasonable period for incident investigation.
- **Marketing consent records:** Until the consent is withdrawn, then for the period required to prove it.

## Your rights

Under Article 11 of the Turkish Personal Data Protection Law (KVKK) you have the right to:

- Learn whether your personal data is processed
- Request information if it has been processed
- Learn the purpose of processing and whether it is used accordingly
- Know the third parties in Türkiye or abroad to whom it is transferred
- Request correction if it is incomplete or inaccurate
- Request its deletion or destruction
- Object to the processing
- Claim compensation if you suffer damage

## How to exercise your rights

You can exercise two rights directly from your account: on the [privacy page](/hesabim/gizlilik) you can download your data or delete your account.

**About account deletion:** When your account is deleted, your name, email address, phone number, addresses and favourites are removed. However, tax law requires order and invoice records to be kept — these records are retained but can no longer be linked to your identity.

For other requests you can write to us via our [contact page](/iletisim). Applications are concluded within thirty days at the latest.

Application email address: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})

## Data security

The main measures we take to protect your data:

- All connections are encrypted (HTTPS).
- Passwords are hashed irreversibly.
- Two-step verification is offered; it is mandatory for administrator accounts.
- You can see your active sessions and close any of them.
- Your password is asked again for critical operations.
- Administrator actions are kept in immutable records.
`;

const ru = `## Оператор персональных данных

Ваши персональные данные обрабатываются компанией **{{SIRKET_UNVANI}}** в качестве оператора данных.

Сведения о компании приведены на [странице информации о продавце](/satici-bilgileri).

## Какие данные мы обрабатываем

### Данные аккаунта

Имя и фамилия, адрес электронной почты, номер телефона, пароль.

**Пароль не хранится в открытом виде.** Он хешируется необратимым методом (bcrypt); никто, включая нас, не может его увидеть.

### Данные заказа и доставки

Адрес доставки, платёжные реквизиты, состав и сумма заказа, трек-номер отправления.

### Платёжные данные

**Данные вашей карты не хранятся в нашей системе.** Оплата принимается через платформу iyzico с 3D Secure. Мы храним только платёжную систему карты и последние четыре цифры — они помогают узнать заказ и недостаточны для совершения платежа.

### Технические данные и данные безопасности

IP-адрес, сведения о браузере и устройстве, записи сессий, неудачные попытки входа.

Эти данные хранятся для защиты аккаунта: чтобы выявлять попытки захвата аккаунта, блокировать подбор паролей и показывать вам активные сессии.

## Цели и правовые основания обработки

- **Заключение и исполнение договора:** приём, подготовка, отправка и доставка заказа; проведение платежей, обработка возвратов и отмен.
- **Исполнение требований закона:** выставление счетов, хранение документов согласно налоговому и торговому законодательству, ответы на запросы уполномоченных органов.
- **Законный интерес:** обеспечение безопасности аккаунтов, предотвращение мошенничества, защита системы.
- **Явное согласие:** отправка рекламных и акционных сообщений. Это согласие **необязательно** и может быть отозвано в любой момент.

## С кем мы делимся данными

- **Платёжная организация (iyzico):** для проведения оплаты.
- **Служба доставки:** имя, адрес и телефон для доставки.
- **Почтовые и SMS-сервисы:** для отправки уведомлений о заказе.
- **Уполномоченные государственные органы:** в случаях, предусмотренных законом.

Помимо этого, ваши данные не передаются третьим лицам, не продаются и не передаются в маркетинговых целях.

## Срок хранения

- **Данные аккаунта:** пока аккаунт активен.
- **Записи о заказах и счетах:** в течение срока хранения, установленного налоговым законодательством.
- **Записи безопасности:** в течение разумного срока для расследования инцидентов.
- **Записи о маркетинговых согласиях:** до отзыва согласия, затем в течение срока, необходимого для его подтверждения.

## Ваши права

Согласно статье 11 Закона Турции о защите персональных данных (KVKK) вы имеете право:

- Узнать, обрабатываются ли ваши персональные данные
- Запросить сведения об их обработке
- Узнать цель обработки и соответствие использования этой цели
- Знать третьих лиц в Турции или за рубежом, которым они переданы
- Потребовать исправления неполных или неточных данных
- Потребовать их удаления или уничтожения
- Возразить против обработки
- Потребовать возмещения ущерба

## Как воспользоваться правами

Два права можно реализовать прямо в аккаунте: на [странице конфиденциальности](/hesabim/gizlilik) можно скачать свои данные или удалить аккаунт.

**Об удалении аккаунта:** при удалении аккаунта удаляются ваше имя, адрес почты, телефон, адреса и избранное. Однако налоговое законодательство обязывает хранить записи о заказах и счетах — они сохраняются, но больше не могут быть связаны с вашей личностью.

По другим вопросам напишите нам через [страницу контактов](/iletisim). Обращения рассматриваются не позднее тридцати дней.

Адрес для обращений: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})

## Безопасность данных

Основные меры защиты ваших данных:

- Все соединения зашифрованы (HTTPS).
- Пароли хешируются необратимо.
- Доступна двухэтапная проверка; для администраторов она обязательна.
- Вы видите активные сессии и можете завершить любую из них.
- Для важных действий пароль запрашивается повторно.
- Действия администраторов фиксируются в неизменяемых журналах.
`;

const ar = `## المسؤول عن البيانات

تُعالَج بياناتك الشخصية من قِبل **{{SIRKET_UNVANI}}** بصفته المسؤول عن البيانات.

يمكنك الاطلاع على معلومات الشركة في [صفحة معلومات البائع](/satici-bilgileri).

## البيانات التي نعالجها

### بيانات الحساب

الاسم الكامل، البريد الإلكتروني، رقم الهاتف، وكلمة المرور.

**لا تُخزَّن كلمة المرور كنص عادي.** تُشفَّر بطريقة لا يمكن عكسها (bcrypt)؛ ولا يستطيع أحد رؤيتها، بما في ذلك نحن.

### بيانات الطلب والتوصيل

عنوان التوصيل، بيانات الفاتورة، محتوى الطلب وقيمته، رقم تتبع الشحنة.

### بيانات الدفع

**لا تُخزَّن بيانات بطاقتك في نظامنا.** يتم الدفع عبر منصة iyzico بتقنية 3D Secure. نحتفظ فقط بنوع البطاقة وآخر أربعة أرقام — وذلك لتتعرّف على طلبك، وهي غير كافية لإجراء أي دفع.

### البيانات التقنية وبيانات الأمان

عنوان IP، معلومات المتصفح والجهاز، سجلات الجلسات، محاولات تسجيل الدخول الفاشلة.

نحتفظ بهذه البيانات لحماية حسابك: لرصد محاولات الاستيلاء على الحساب، ومنع هجمات التخمين، وعرض جلساتك النشطة.

## أغراض المعالجة وأسسها القانونية

- **إبرام العقد وتنفيذه:** استلام طلبك وتجهيزه وشحنه وتسليمه، وتنفيذ عمليات الدفع، ومعالجة طلبات الإرجاع والإلغاء.
- **الالتزام القانوني:** إصدار الفواتير، وحفظ المستندات وفق التشريعات الضريبية والتجارية، والاستجابة لطلبات الجهات المختصة.
- **المصلحة المشروعة:** تأمين الحسابات، ومنع الاحتيال، وحماية أمن النظام.
- **الموافقة الصريحة:** إرسال الرسائل الترويجية والعروض. هذه الموافقة **اختيارية** ويمكن سحبها في أي وقت.

## مع من نشارك البيانات

- **مؤسسة الدفع (iyzico):** لإتمام عملية الدفع.
- **شركة الشحن:** الاسم والعنوان ورقم الهاتف لغرض التوصيل.
- **مزودو البريد الإلكتروني والرسائل النصية:** لإرسال إشعارات الطلب.
- **الجهات العامة المختصة:** عند وجود طلب قانوني.

فيما عدا ذلك، لا تُشارك بياناتك مع أطراف ثالثة ولا تُباع ولا تُنقل لأغراض تسويقية.

## مدة الاحتفاظ

- **بيانات الحساب:** طالما كان حسابك نشطًا.
- **سجلات الطلبات والفواتير:** طوال مدة الحفظ القانونية وفق التشريعات الضريبية.
- **سجلات الأمان:** لمدة معقولة لأغراض التحقيق في الحوادث.
- **سجلات موافقات التسويق:** حتى سحب الموافقة، ثم طوال مدة الالتزام بالإثبات.

## حقوقك

بموجب المادة 11 من قانون حماية البيانات الشخصية التركي (KVKK) يحق لك:

- معرفة ما إذا كانت بياناتك الشخصية تُعالَج
- طلب معلومات عنها إن كانت تُعالَج
- معرفة غرض المعالجة وما إذا كانت تُستخدم وفقًا له
- معرفة الأطراف الثالثة داخل تركيا أو خارجها التي نُقلت إليها
- طلب تصحيحها إن كانت ناقصة أو غير صحيحة
- طلب حذفها أو إتلافها
- الاعتراض على المعالجة
- المطالبة بالتعويض في حال تعرّضك لضرر

## كيف تمارس حقوقك

يمكنك ممارسة حقّين مباشرة من حسابك: من [صفحة الخصوصية](/hesabim/gizlilik) يمكنك تنزيل بياناتك أو حذف حسابك.

**بخصوص حذف الحساب:** عند حذف حسابك تُزال بيانات اسمك وبريدك الإلكتروني وهاتفك وعناوينك ومفضلاتك. غير أن التشريعات الضريبية تُلزم بحفظ سجلات الطلبات والفواتير — فتُحفظ هذه السجلات دون إمكانية ربطها بهويتك.

لبقية الطلبات يمكنك مراسلتنا عبر [صفحة التواصل](/iletisim). تُستكمل الطلبات خلال ثلاثين يومًا كحد أقصى.

البريد الإلكتروني لتقديم الطلبات: [{{SIRKET_EPOSTA}}](mailto:{{SIRKET_EPOSTA}})

## أمن البيانات

أبرز التدابير التي نتخذها لحماية بياناتك:

- جميع الاتصالات مشفّرة (HTTPS).
- تُشفَّر كلمات المرور بطريقة لا يمكن عكسها.
- يتوفر التحقق بخطوتين، وهو إلزامي لحسابات المسؤولين.
- يمكنك رؤية جلساتك النشطة وإغلاق أي منها.
- تُطلب كلمة المرور مجددًا عند العمليات الحساسة.
- تُحفظ عمليات المسؤولين في سجلات غير قابلة للتعديل.
`;

export const KVKK_DEFAULT: Record<LegalLocale, string> = { tr, en, ru, ar };
