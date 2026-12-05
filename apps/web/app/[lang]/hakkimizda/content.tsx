import Link from "next/link";
import type { Locale } from "@/i18n/config";

// ============================================================
//  HAKKIMIZDA — DIL BAZLI GOVDE
//
//  Uzun metin sozluge (istemci paketine) girmesin diye burada,
//  yalnizca sunucuda. Her dil ayni basliklari ayni sirada tasir;
//  bir bolum eklenirse DORT dile de eklenmeli.
// ============================================================

type BodyProps = { href: (path: string) => string };

function Tr({ href }: BodyProps) {
  return (
    <>
      <h2>Neden (Telif)-ETicaret-Sitesi</h2>
      <p>
        Nargile, aceleye gelmeyen bir keyiftir. Gövdenin dengesi, şaftın
        işçiliği, marpucun dokusu — hepsi deneyimin parçası. Biz bu detayların
        peşine düşen, malzemeden bitişe kadar her aşamayı önemseyen bir marka
        kurduk.
      </p>
      <p>
        (Telif)-ETicaret-Sitesi çatısı altında beş ayrı koleksiyon var. Her biri farklı bir
        ihtiyaca cevap veriyor; hepsi aynı kalite anlayışını paylaşıyor.
      </p>

      <h2>Koleksiyonlarımız</h2>

      <h3>TELIF_ETICARET — Premium nargile takımları</h3>
      <p>
        Üst segment gövdeler. Sınırlı üretim, el işçiliği detaylar ve özenle
        seçilmiş malzemeler. Koleksiyonun en iddialı parçaları burada.
      </p>

      <h3>demo-klasik — Geleneksel nargile takımları</h3>
      <p>
        Klasik formlar, tanıdık siluetler. Geleneksel nargile kültürünü modern
        üretim standartlarıyla buluşturuyor.
      </p>

      <h3>demo-modern — Nargile aksesuarları</h3>
      <p>
        Marpuç, başlık, pens, kömür yönetimi ve bakım ürünleri. Deneyimi
        tamamlayan parçalar.
      </p>

      <h3>demo-sade — Restoran ve işletme ekipmanları</h3>
      <p>
        Yoğun kullanıma dayanıklı, servis pratiği düşünülerek tasarlanmış
        ürünler. Kafe ve restoranların günlük operasyonu için.
      </p>

      <h3>ATÖLYE — Kendi nargileni tasarla</h3>
      <p>
        Gövde, şaft, renk ve detayları kendiniz seçin; biz üretelim. Size özel,
        tek parça.
      </p>

      <h2>Nasıl çalışıyoruz</h2>
      <ul>
        <li>
          <strong>Ürün seçimi:</strong> Kataloğumuza giren her ürün elden
          geçiyor. Beğenmediğimizi satmıyoruz.
        </li>
        <li>
          <strong>Stok doğruluğu:</strong> Sitede stokta görünen ürün gerçekten
          stokta. Sipariş sonrası &quot;ürün kalmamış&quot; mesajı almazsınız.
        </li>
        <li>
          <strong>Güvenli ödeme:</strong> Tüm kart ödemeleri 3D Secure ile
          alınır. Kart bilgileriniz sistemimizde saklanmaz.
        </li>
        <li>
          <strong>Şeffaf iade:</strong> Cayma hakkınızı zorlaştıran bir süreç
          kurmuyoruz. Koşullar{" "}
          <Link href={href("/iade-degisim")}>iade sayfasında</Link> açıkça yazılı.
        </li>
      </ul>

      <h2>Tütün satmıyoruz</h2>
      <p>
        (Telif)-ETicaret-Sitesi yalnızca nargile takımları, aksesuar ve ekipman satar. Tütün
        mamulü satışı yapmaz.
      </p>

      <h2>İletişim</h2>
      <p>
        Sorularınız için <Link href={href("/iletisim")}>iletişim sayfamızdan</Link> bize
        ulaşabilir, kurumsal bilgilerimizi{" "}
        <Link href={href("/satici-bilgileri")}>satıcı bilgileri sayfasında</Link>{" "}
        görebilirsiniz.
      </p>
    </>
  );
}

function En({ href }: BodyProps) {
  return (
    <>
      <h2>Why (Telif)-ETicaret-Sitesi</h2>
      <p>
        Hookah is a pleasure that can&apos;t be rushed. The balance of the base,
        the craftsmanship of the stem, the feel of the hose — all of it is part of
        the experience. We built a brand that chases these details and cares
        about every stage, from materials to finish.
      </p>
      <p>
        There are five collections under the (Telif)-ETicaret-Sitesi roof. Each answers a different
        need; all share the same understanding of quality.
      </p>

      <h2>Our collections</h2>

      <h3>TELIF_ETICARET — Premium hookah sets</h3>
      <p>
        High-end bases. Limited production, handcrafted details and carefully
        selected materials. The most ambitious pieces of the range live here.
      </p>

      <h3>demo-klasik — Traditional hookah sets</h3>
      <p>
        Classic forms, familiar silhouettes. Traditional hookah culture meets
        modern production standards.
      </p>

      <h3>demo-modern — Hookah accessories</h3>
      <p>
        Hoses, bowls, tongs, heat management and care products. The pieces that
        complete the experience.
      </p>

      <h3>demo-sade — Restaurant and business equipment</h3>
      <p>
        Products built to withstand heavy use and designed with service in mind.
        For the day-to-day operation of cafés and restaurants.
      </p>

      <h3>ATELIER — Design your own hookah</h3>
      <p>
        Choose the base, stem, colour and details yourself; we&apos;ll make it.
        One of a kind, made for you.
      </p>

      <h2>How we work</h2>
      <ul>
        <li>
          <strong>Product selection:</strong> Every product in our catalogue is
          hand-checked. We don&apos;t sell what we don&apos;t like.
        </li>
        <li>
          <strong>Accurate stock:</strong> If a product shows as in stock, it
          really is. You won&apos;t get an &quot;out of stock&quot; message after
          ordering.
        </li>
        <li>
          <strong>Secure payment:</strong> All card payments are taken with 3D
          Secure. Your card details are not stored on our systems.
        </li>
        <li>
          <strong>Transparent returns:</strong> We don&apos;t make your right of
          withdrawal hard to use. The terms are clearly written on the{" "}
          <Link href={href("/iade-degisim")}>returns page</Link>.
        </li>
      </ul>

      <h2>We don&apos;t sell tobacco</h2>
      <p>
        (Telif)-ETicaret-Sitesi sells only hookah sets, accessories and equipment. We do not sell
        tobacco products.
      </p>

      <h2>Contact</h2>
      <p>
        You can reach us through our <Link href={href("/iletisim")}>contact page</Link>{" "}
        and find our company details on the{" "}
        <Link href={href("/satici-bilgileri")}>seller information page</Link>.
      </p>
    </>
  );
}

function Ru({ href }: BodyProps) {
  return (
    <>
      <h2>Почему (Telif)-ETicaret-Sitesi</h2>
      <p>
        Кальян — удовольствие, которое не терпит спешки. Баланс колбы, работа
        над шахтой, фактура шланга — всё это часть впечатления. Мы создали
        бренд, который гонится за этими деталями и заботится о каждом этапе — от
        материала до финишной отделки.
      </p>
      <p>
        Под крышей (Telif)-ETicaret-Sitesi — пять коллекций. Каждая отвечает своей задаче, но все
        разделяют одно понимание качества.
      </p>

      <h2>Наши коллекции</h2>

      <h3>TELIF_ETICARET — Премиальные кальяны</h3>
      <p>
        Колбы высокого класса. Ограниченный выпуск, ручная работа и тщательно
        подобранные материалы. Здесь — самые амбициозные изделия.
      </p>

      <h3>demo-klasik — Традиционные кальяны</h3>
      <p>
        Классические формы и знакомые силуэты. Традиционная культура кальяна
        встречается с современными стандартами производства.
      </p>

      <h3>demo-modern — Аксессуары для кальяна</h3>
      <p>
        Шланги, чаши, щипцы, калауды и средства ухода. Всё, что дополняет
        впечатление.
      </p>

      <h3>demo-sade — Оборудование для ресторанов и бизнеса</h3>
      <p>
        Изделия, рассчитанные на интенсивное использование и удобство
        обслуживания. Для ежедневной работы кафе и ресторанов.
      </p>

      <h3>МАСТЕРСКАЯ — Создайте свой кальян</h3>
      <p>
        Выберите колбу, шахту, цвет и детали сами — мы изготовим. Единственный в
        своём роде, специально для вас.
      </p>

      <h2>Как мы работаем</h2>
      <ul>
        <li>
          <strong>Отбор товаров:</strong> каждый товар в каталоге проверен
          вручную. Мы не продаём то, что не нравится нам самим.
        </li>
        <li>
          <strong>Точные остатки:</strong> если товар отмечен как «в наличии»,
          он действительно есть. После заказа вы не получите сообщение «товар
          закончился».
        </li>
        <li>
          <strong>Безопасная оплата:</strong> все платежи картой проходят с 3D
          Secure. Данные карты не хранятся в нашей системе.
        </li>
        <li>
          <strong>Прозрачный возврат:</strong> мы не усложняем право на отказ от
          покупки. Условия ясно изложены на{" "}
          <Link href={href("/iade-degisim")}>странице возврата</Link>.
        </li>
      </ul>

      <h2>Мы не продаём табак</h2>
      <p>
        (Telif)-ETicaret-Sitesi продаёт только кальяны, аксессуары и оборудование. Табачную
        продукцию мы не продаём.
      </p>

      <h2>Контакты</h2>
      <p>
        Связаться с нами можно через <Link href={href("/iletisim")}>страницу контактов</Link>,
        а реквизиты компании указаны на{" "}
        <Link href={href("/satici-bilgileri")}>странице информации о продавце</Link>.
      </p>
    </>
  );
}

function Ar({ href }: BodyProps) {
  return (
    <>
      <h2>لماذا (Telif)-ETicaret-Sitesi</h2>
      <p>
        الأرجيلة متعة لا تحتمل العجلة. توازن القاعدة، وإتقان الجسم، وملمس
        الخرطوم — كلها جزء من التجربة. أسسنا علامة تلاحق هذه التفاصيل وتهتم بكل
        مرحلة، من الخامة حتى اللمسة الأخيرة.
      </p>
      <p>
        تضم (Telif)-ETicaret-Sitesi خمس مجموعات. تلبي كل منها حاجة مختلفة، وتشترك جميعها في الفهم
        نفسه للجودة.
      </p>

      <h2>مجموعاتنا</h2>

      <h3>TELIF_ETICARET — أطقم أرجيلة فاخرة</h3>
      <p>
        قواعد من الفئة العليا. إنتاج محدود وتفاصيل يدوية وخامات مختارة بعناية.
        هنا أكثر قطع المجموعة طموحًا.
      </p>

      <h3>demo-klasik — أطقم أرجيلة تقليدية</h3>
      <p>
        أشكال كلاسيكية وخطوط مألوفة. تلتقي ثقافة الأرجيلة التقليدية بمعايير
        الإنتاج الحديثة.
      </p>

      <h3>demo-modern — إكسسوارات الأرجيلة</h3>
      <p>
        خراطيم ورؤوس وملاقط ومنظمات حرارة ومنتجات عناية. القطع التي تكمل
        التجربة.
      </p>

      <h3>demo-sade — معدات المطاعم والأعمال</h3>
      <p>
        منتجات تتحمل الاستخدام المكثف ومصممة مع مراعاة عملية الخدمة. للتشغيل
        اليومي في المقاهي والمطاعم.
      </p>

      <h3>الورشة — صمّم أرجيلتك</h3>
      <p>
        اختر القاعدة والجسم واللون والتفاصيل بنفسك، ونحن نصنعها. قطعة فريدة
        مصنوعة لك.
      </p>

      <h2>كيف نعمل</h2>
      <ul>
        <li>
          <strong>اختيار المنتجات:</strong> كل منتج في كتالوجنا يُفحص يدويًا.
          لا نبيع ما لا يعجبنا.
        </li>
        <li>
          <strong>دقة المخزون:</strong> المنتج الظاهر متوفرًا في الموقع متوفر
          فعلًا. لن تتلقى رسالة &quot;نفدت الكمية&quot; بعد الطلب.
        </li>
        <li>
          <strong>دفع آمن:</strong> تتم جميع مدفوعات البطاقات عبر 3D Secure. لا
          نخزّن بيانات بطاقتك في أنظمتنا.
        </li>
        <li>
          <strong>إرجاع شفاف:</strong> لا نعقّد ممارسة حقك في العدول. الشروط
          مكتوبة بوضوح في{" "}
          <Link href={href("/iade-degisim")}>صفحة الإرجاع</Link>.
        </li>
      </ul>

      <h2>لا نبيع التبغ</h2>
      <p>
        تبيع (Telif)-ETicaret-Sitesi أطقم الأرجيلة والإكسسوارات والمعدات فقط، ولا تبيع منتجات
        التبغ.
      </p>

      <h2>التواصل</h2>
      <p>
        يمكنك التواصل معنا عبر <Link href={href("/iletisim")}>صفحة الاتصال</Link>،
        والاطلاع على بيانات شركتنا في{" "}
        <Link href={href("/satici-bilgileri")}>صفحة معلومات البائع</Link>.
      </p>
    </>
  );
}

export const ABOUT_BODY: Record<Locale, (props: BodyProps) => React.ReactNode> = {
  tr: Tr,
  en: En,
  ru: Ru,
  ar: Ar,
};
