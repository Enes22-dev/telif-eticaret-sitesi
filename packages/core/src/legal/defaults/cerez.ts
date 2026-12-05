import type { LegalLocale } from "../registry";

// ============================================================
//  CEREZ POLITIKASI — MADDE 7 (varsayilan metin)
//
//  Metin cerez-onay sisteminin GERCEK davranisini anlatir.
//  {{CEREZ_TERCIH_BUTONU}} tek basina bir satirda durursa
//  yerine "onayimi geri al" dugmesi konur.
// ============================================================

const tr = `## Çerez nedir

Çerezler, bir siteyi ziyaret ettiğinizde tarayıcınıza kaydedilen küçük metin dosyalarıdır. Sitenin sizi hatırlamasını, oturumunuzun açık kalmasını ve sepetinizin korunmasını sağlarlar.

## Kullandığımız çerez türleri

### Zorunlu çerezler

Sitenin çalışması için gereklidir; kapatılamaz ve **rıza gerektirmez**.

- **Oturum çerezi:** Giriş yaptığınızda oluşur, kim olduğunuzu hatırlar. Tarayıcınızdaki JavaScript bu çerezi okuyamaz.
- **Güvenlik çerezleri:** Form gönderimlerinin gerçekten sizden geldiğini doğrular.
- **Çerez tercihi:** Bu sayfadaki seçimlerinizi hatırlar.

### Analitik çerezler

Ziyaretçi sayısını ve sayfa gezinme alışkanlıklarını ölçer. Hangi sayfaların işe yaradığını, nerede takılma yaşandığını anlamamıza yardımcı olur.

**Varsayılan olarak kapalıdır.** Siz açıkça onay verene kadar yüklenmez.

### Pazarlama çerezleri

İlgi alanlarınıza uygun kampanya gösterilmesini sağlar. **Varsayılan olarak kapalıdır.**

### Tercih çerezleri

Dil, para birimi ve görünüm tercihlerinizi hatırlar. **Varsayılan olarak kapalıdır.**

## Rıza almadan çerez yüklemiyoruz

Zorunlu olmayan hiçbir çerez, siz onay vermeden yüklenmez. Siteyi kullanmaya devam etmeniz onay sayılmaz; çerez bildirimindeki seçiminiz esastır.

"Tümünü reddet" seçeneği, "Tümünü kabul et" ile aynı kolaylıkta sunulur.

## Tercihlerinizi değiştirme

Verdiğiniz onayı istediğiniz zaman geri alabilirsiniz. Geri aldığınızda çerez tercihiniz sıfırlanır ve daha önce yüklenmiş izleme çerezleri silinir.

{{CEREZ_TERCIH_BUTONU}}

## Tarayıcı ayarları

Çerezleri tarayıcı ayarlarınızdan da yönetebilir veya tamamen engelleyebilirsiniz. Ancak zorunlu çerezleri engellerseniz giriş yapamaz ve sipariş veremezsiniz.

## Saklama süresi

- **Oturum çerezi:** Çıkış yapana veya oturum süresi dolana kadar.
- **Çerez tercihi:** 180 gün. Süre dolduğunda tercihiniz yeniden sorulur.

Çerez politikamız değişirse tercihiniz sıfırlanır ve size yeniden sorulur. Eski onayınız yeni bir izleme aracına dayanak yapılmaz.

## Daha fazlası

Kişisel verilerinizi nasıl işlediğimizi [KVKK aydınlatma metninde](/kvkk) bulabilirsiniz.
`;

const en = `## What is a cookie

Cookies are small text files saved in your browser when you visit a site. They let the site remember you, keep you signed in and preserve your cart.

## Types of cookies we use

### Essential cookies

Required for the site to work; they cannot be turned off and **do not require consent**.

- **Session cookie:** Created when you sign in; remembers who you are. JavaScript in your browser cannot read this cookie.
- **Security cookies:** Verify that form submissions really come from you.
- **Cookie preference:** Remembers your choices on this page.

### Analytics cookies

Measure visitor numbers and browsing habits. They help us understand which pages work and where people get stuck.

**Off by default.** Not loaded until you explicitly consent.

### Marketing cookies

Allow campaigns relevant to your interests to be shown. **Off by default.**

### Preference cookies

Remember your language, currency and display preferences. **Off by default.**

## We do not load cookies without consent

No non-essential cookie is loaded without your consent. Continuing to use the site does not count as consent; your choice in the cookie notice is what matters.

The "Reject all" option is offered just as easily as "Accept all".

## Changing your preferences

You can withdraw your consent at any time. When you do, your cookie preference is reset and previously loaded tracking cookies are deleted.

{{CEREZ_TERCIH_BUTONU}}

## Browser settings

You can also manage or completely block cookies in your browser settings. However, if you block essential cookies you will not be able to sign in or place orders.

## Retention period

- **Session cookie:** Until you sign out or the session expires.
- **Cookie preference:** 180 days. When it expires, you are asked again.

If our cookie policy changes, your preference is reset and you are asked again. A previous consent is never used as the basis for a new tracking tool.

## More

You can find how we process your personal data in the [KVKK information notice](/kvkk).
`;

const ru = `## Что такое cookie

Cookie — небольшие текстовые файлы, которые сохраняются в браузере при посещении сайта. Они позволяют сайту узнавать вас, сохранять вход в аккаунт и содержимое корзины.

## Какие cookie мы используем

### Обязательные cookie

Необходимы для работы сайта; их нельзя отключить, и они **не требуют согласия**.

- **Cookie сессии:** создаётся при входе и запоминает, кто вы. JavaScript в браузере не может его прочитать.
- **Cookie безопасности:** подтверждают, что отправка форм действительно исходит от вас.
- **Настройка cookie:** запоминает ваш выбор на этой странице.

### Аналитические cookie

Измеряют число посетителей и то, как они перемещаются по сайту. Помогают понять, какие страницы полезны и где возникают трудности.

**По умолчанию выключены.** Не загружаются, пока вы явно не дадите согласие.

### Маркетинговые cookie

Позволяют показывать акции, соответствующие вашим интересам. **По умолчанию выключены.**

### Cookie предпочтений

Запоминают язык, валюту и настройки отображения. **По умолчанию выключены.**

## Мы не загружаем cookie без согласия

Ни один необязательный cookie не загружается без вашего согласия. Продолжение использования сайта не считается согласием; значение имеет только ваш выбор в уведомлении о cookie.

Вариант «Отклонить все» доступен так же легко, как «Принять все».

## Изменение настроек

Вы можете отозвать согласие в любое время. После этого настройка cookie сбрасывается, а ранее загруженные отслеживающие cookie удаляются.

{{CEREZ_TERCIH_BUTONU}}

## Настройки браузера

Вы также можете управлять cookie или полностью блокировать их в настройках браузера. Однако при блокировке обязательных cookie вы не сможете войти в аккаунт и оформить заказ.

## Срок хранения

- **Cookie сессии:** до выхода из аккаунта или истечения сессии.
- **Настройка cookie:** 180 дней. По истечении срока вас спросят снова.

Если политика cookie изменится, ваша настройка сбрасывается и вас спросят снова. Прежнее согласие не используется как основание для нового инструмента отслеживания.

## Подробнее

О том, как мы обрабатываем персональные данные, читайте в [уведомлении KVKK](/kvkk).
`;

const ar = `## ما هي ملفات تعريف الارتباط

ملفات تعريف الارتباط ملفات نصية صغيرة تُحفظ في متصفحك عند زيارة موقع ما. تتيح للموقع تذكّرك، وإبقاء جلستك مفتوحة، والحفاظ على سلة التسوق.

## أنواع ملفات تعريف الارتباط التي نستخدمها

### الملفات الضرورية

لازمة لعمل الموقع؛ لا يمكن تعطيلها و**لا تتطلب موافقة**.

- **ملف الجلسة:** يُنشأ عند تسجيل الدخول ويتذكر هويتك. لا يمكن لـ JavaScript في متصفحك قراءته.
- **ملفات الأمان:** تتحقق من أن إرسال النماذج صادر منك فعلًا.
- **تفضيل ملفات تعريف الارتباط:** يتذكر اختياراتك في هذه الصفحة.

### ملفات التحليلات

تقيس عدد الزوار وعادات التصفح، وتساعدنا على فهم الصفحات المفيدة ومواضع التعثر.

**معطّلة افتراضيًا.** لا تُحمَّل حتى توافق صراحةً.

### ملفات التسويق

تتيح عرض حملات تناسب اهتماماتك. **معطّلة افتراضيًا.**

### ملفات التفضيلات

تتذكر تفضيلات اللغة والعملة والعرض. **معطّلة افتراضيًا.**

## لا نحمّل ملفات تعريف الارتباط دون موافقة

لا يُحمَّل أي ملف غير ضروري دون موافقتك. استمرارك في استخدام الموقع لا يُعدّ موافقة؛ العبرة باختيارك في إشعار ملفات تعريف الارتباط.

يُتاح خيار "رفض الكل" بنفس سهولة خيار "قبول الكل".

## تغيير تفضيلاتك

يمكنك سحب موافقتك في أي وقت. عند ذلك يُعاد ضبط تفضيلك وتُحذف ملفات التتبع التي حُمّلت سابقًا.

{{CEREZ_TERCIH_BUTONU}}

## إعدادات المتصفح

يمكنك أيضًا إدارة ملفات تعريف الارتباط أو حظرها كليًا من إعدادات متصفحك. لكن إذا حظرت الملفات الضرورية فلن تتمكن من تسجيل الدخول أو إجراء الطلبات.

## مدة الاحتفاظ

- **ملف الجلسة:** حتى تسجيل الخروج أو انتهاء الجلسة.
- **تفضيل ملفات تعريف الارتباط:** 180 يومًا. وعند انتهائها يُطلب اختيارك مجددًا.

إذا تغيّرت سياستنا يُعاد ضبط تفضيلك ويُطلب منك الاختيار مجددًا. ولا تُستخدم موافقتك السابقة أساسًا لأداة تتبع جديدة.

## المزيد

يمكنك معرفة كيفية معالجة بياناتك الشخصية في [إشعار KVKK](/kvkk).
`;

export const CEREZ_DEFAULT: Record<LegalLocale, string> = { tr, en, ru, ar };
