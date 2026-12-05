import Link from "next/link";
import type { Locale } from "@/i18n/config";

// ============================================================
//  IADE & DEGISIM — DIL BAZLI GOVDE
//
//  Cayma suresi (days) panelden gelir, yasal alt sinir 14 gun
//  sayfada uygulanir.
// ============================================================

type BodyProps = { href: (path: string) => string; days: number };

function Tr({ href, days }: BodyProps) {
  return (
    <>
      <h2>Cayma hakkı</h2>
      <p>
        Ürünü teslim aldığınız tarihten itibaren{" "}
        <strong>{days} gün</strong> içinde hiçbir gerekçe göstermeksizin cayma
        hakkınızı kullanabilirsiniz.
      </p>

      <h2>İade koşulları</h2>
      <ul>
        <li>Ürün kullanılmamış ve denenmemiş olmalıdır.</li>
        <li>
          Orijinal ambalajı, etiketleri ve varsa hediye/aksesuar parçaları
          eksiksiz olmalıdır.
        </li>
        <li>
          Fatura veya sipariş numarası ile birlikte gönderilmelidir.
        </li>
      </ul>

      <h2>İade edilemeyen ürünler</h2>
      <p>Mevzuat gereği aşağıdaki ürünlerde cayma hakkı kullanılamaz:</p>
      <ul>
        <li>
          <strong>Kişiye özel üretilen ürünler.</strong> Atölye siparişleri ve
          özel tasarım gövdeler bu kapsamdadır; üretime başlandıktan sonra iade
          alınamaz.
        </li>
        <li>
          <strong>Hijyen gereği iade edilemeyen ürünler.</strong> Ağızlık,
          marpuç ucu gibi doğrudan temas eden ürünler ambalajı açıldıysa iade
          alınamaz.
        </li>
        <li>
          Tesliminden sonra başka ürünlerle karışan ve ayrıştırılması mümkün
          olmayan ürünler.
        </li>
      </ul>

      <h2>Hasarlı veya ayıplı ürün</h2>
      <p>
        Ürün hasarlı, eksik veya tanıtımdan farklı geldiyse cayma süresi
        kısıtlaması aranmaz. Bu durumda kargo ücreti tarafımızca karşılanır.
        Paketi teslim alırken hasar fark ederseniz{" "}
        <strong>teslim almayın</strong> ve kargo görevlisine tutanak tutturun.
      </p>

      <h2>İade nasıl yapılır</h2>
      <ol>
        <li>
          <Link href={href("/hesabim/siparislerim")}>Siparişlerim</Link> sayfasından
          ilgili siparişi açın.
        </li>
        <li>
          &quot;İade talebi oluştur&quot; butonuna basıp sebebini yazın.
        </li>
        <li>
          Talebiniz değerlendirilir ve size kargo yönergesi iletilir.
        </li>
        <li>
          Ürün elimize ulaşıp kontrol edildikten sonra iade süreci başlatılır.
        </li>
      </ol>

      <h2>Ücret iadesi</h2>
      <p>
        İadeniz onaylandıktan sonra ödeme, siparişte kullandığınız yöntemle
        yapılır. Kartla ödeme yaptıysanız tutar kartınıza iade edilir; bankanıza
        bağlı olarak hesabınıza yansıması <strong>3-10 iş günü</strong>{" "}
        sürebilir.
      </p>
      <p>
        Kupon kullandıysanız iade tutarı, kuponun düşüldüğü ödenen tutar
        üzerinden hesaplanır. Sipariş tamamen iade edilirse kupon hakkınız geri
        yüklenir.
      </p>

      <h2>Değişim</h2>
      <p>
        Doğrudan değişim yerine iade sürecini kullanıyoruz: iadeniz
        tamamlandıktan sonra istediğiniz ürünü yeniden sipariş
        verebilirsiniz. Böylece stok ve fiyat karışıklığı yaşanmaz.
      </p>

      <h2>İade kargo ücreti</h2>
      <p>
        Cayma hakkı kapsamındaki iadelerde kargo ücreti alıcıya, hasarlı veya
        ayıplı ürün iadelerinde satıcıya aittir.
      </p>

      <p>
        Sorularınız için <Link href={href("/iletisim")}>bize yazabilirsiniz</Link>.
      </p>
    </>
  );
}

function En({ href, days }: BodyProps) {
  return (
    <>
      <h2>Right of withdrawal</h2>
      <p>
        You can exercise your right of withdrawal without giving any reason
        within <strong>{days} days</strong> of receiving the product.
      </p>

      <h2>Return conditions</h2>
      <ul>
        <li>The product must be unused and untried.</li>
        <li>
          The original packaging, labels and any gift/accessory parts must be
          complete.
        </li>
        <li>It must be sent with the invoice or order number.</li>
      </ul>

      <h2>Non-returnable products</h2>
      <p>Under the regulations, the right of withdrawal does not apply to:</p>
      <ul>
        <li>
          <strong>Products made to order.</strong> Atelier orders and custom-designed
          bases are included; they cannot be returned once production has started.
        </li>
        <li>
          <strong>Products that cannot be returned for hygiene reasons.</strong>{" "}
          Items in direct contact with the mouth, such as mouthpieces and hose
          tips, cannot be returned if their packaging has been opened.
        </li>
        <li>
          Products that have been mixed with other items after delivery and
          cannot be separated.
        </li>
      </ul>

      <h2>Damaged or defective products</h2>
      <p>
        If the product arrives damaged, incomplete or different from its
        description, the withdrawal period does not apply and we cover the
        shipping cost. If you notice damage when receiving the package,{" "}
        <strong>do not accept it</strong> and have the courier draw up a report.
      </p>

      <h2>How to return</h2>
      <ol>
        <li>
          Open the order from the <Link href={href("/hesabim/siparislerim")}>My orders</Link>{" "}
          page.
        </li>
        <li>Press &quot;Request a return&quot; and write the reason.</li>
        <li>Your request is reviewed and shipping instructions are sent to you.</li>
        <li>The refund process starts once the product reaches us and is checked.</li>
      </ol>

      <h2>Refunds</h2>
      <p>
        Once your return is approved, the refund is made using the payment
        method of the order. If you paid by card, the amount is refunded to your
        card; depending on your bank, it may take <strong>3–10 business days</strong>{" "}
        to appear.
      </p>
      <p>
        If you used a coupon, the refund is calculated on the amount actually
        paid after the coupon. If the whole order is returned, your coupon is
        restored.
      </p>

      <h2>Exchanges</h2>
      <p>
        Instead of direct exchanges we use the return process: once your return
        is completed, you can order the product you want. This avoids stock and
        price mix-ups.
      </p>

      <h2>Return shipping cost</h2>
      <p>
        For returns under the right of withdrawal, the shipping cost is paid by
        the buyer; for damaged or defective products, by the seller.
      </p>

      <p>
        If you have questions, <Link href={href("/iletisim")}>write to us</Link>.
      </p>
    </>
  );
}

function Ru({ href, days }: BodyProps) {
  return (
    <>
      <h2>Право на отказ</h2>
      <p>
        Вы можете отказаться от покупки без объяснения причин в течение{" "}
        <strong>{days} дней</strong> с момента получения товара.
      </p>

      <h2>Условия возврата</h2>
      <ul>
        <li>Товар не должен быть в употреблении или опробован.</li>
        <li>
          Оригинальная упаковка, ярлыки и подарочные/дополнительные детали (если
          есть) должны быть в полном комплекте.
        </li>
        <li>Товар отправляется вместе со счётом или номером заказа.</li>
      </ul>

      <h2>Товары, не подлежащие возврату</h2>
      <p>По закону право на отказ не распространяется на:</p>
      <ul>
        <li>
          <strong>Товары, изготовленные на заказ.</strong> Сюда относятся заказы
          мастерской и колбы индивидуального дизайна; после начала производства
          возврат невозможен.
        </li>
        <li>
          <strong>Товары, не подлежащие возврату по гигиеническим причинам.</strong>{" "}
          Мундштуки, наконечники шлангов и другие изделия, контактирующие со ртом,
          не принимаются, если упаковка вскрыта.
        </li>
        <li>
          Товары, которые после доставки смешались с другими и не могут быть
          отделены.
        </li>
      </ul>

      <h2>Повреждённый или бракованный товар</h2>
      <p>
        Если товар пришёл повреждённым, неполным или не соответствует описанию,
        срок на отказ не применяется, а доставку оплачиваем мы. Если вы заметили
        повреждение при получении, <strong>не принимайте посылку</strong> и
        попросите курьера составить акт.
      </p>

      <h2>Как оформить возврат</h2>
      <ol>
        <li>
          Откройте заказ на странице <Link href={href("/hesabim/siparislerim")}>Мои заказы</Link>.
        </li>
        <li>Нажмите «Запросить возврат» и укажите причину.</li>
        <li>Мы рассмотрим запрос и пришлём инструкции по отправке.</li>
        <li>Возврат средств начнётся после получения и проверки товара.</li>
      </ol>

      <h2>Возврат денег</h2>
      <p>
        После одобрения возврата деньги возвращаются тем же способом, которым был
        оплачен заказ. При оплате картой сумма возвращается на карту; в
        зависимости от банка зачисление может занять <strong>3–10 рабочих дней</strong>.
      </p>
      <p>
        Если вы использовали промокод, возврат рассчитывается от фактически
        оплаченной суммы. При полном возврате заказа промокод восстанавливается.
      </p>

      <h2>Обмен</h2>
      <p>
        Вместо прямого обмена мы используем возврат: после его завершения вы
        можете заказать нужный товар заново. Так не возникает путаницы с
        остатками и ценами.
      </p>

      <h2>Стоимость обратной доставки</h2>
      <p>
        При возврате в рамках права на отказ доставку оплачивает покупатель, при
        возврате повреждённого или бракованного товара — продавец.
      </p>

      <p>
        Если у вас есть вопросы, <Link href={href("/iletisim")}>напишите нам</Link>.
      </p>
    </>
  );
}

function Ar({ href, days }: BodyProps) {
  return (
    <>
      <h2>حق العدول</h2>
      <p>
        يمكنك ممارسة حقك في العدول دون إبداء أي سبب خلال{" "}
        <strong>{days} يومًا</strong> من تاريخ استلام المنتج.
      </p>

      <h2>شروط الإرجاع</h2>
      <ul>
        <li>يجب أن يكون المنتج غير مستخدم ولم تتم تجربته.</li>
        <li>يجب أن تكون العبوة الأصلية والملصقات والقطع الإضافية أو الهدايا (إن وجدت) كاملة.</li>
        <li>يجب إرساله مع الفاتورة أو رقم الطلب.</li>
      </ul>

      <h2>المنتجات غير القابلة للإرجاع</h2>
      <p>بموجب اللوائح، لا يسري حق العدول على:</p>
      <ul>
        <li>
          <strong>المنتجات المصنوعة حسب الطلب.</strong> تشمل طلبات الورشة
          والقواعد ذات التصميم الخاص؛ ولا يمكن إرجاعها بعد بدء الإنتاج.
        </li>
        <li>
          <strong>المنتجات غير القابلة للإرجاع لأسباب صحية.</strong> مثل المباسم
          وأطراف الخراطيم التي تلامس الفم مباشرة، إذا فُتحت عبوتها.
        </li>
        <li>المنتجات التي اختلطت بغيرها بعد التسليم ولا يمكن فصلها.</li>
      </ul>

      <h2>المنتجات التالفة أو المعيبة</h2>
      <p>
        إذا وصل المنتج تالفًا أو ناقصًا أو مختلفًا عن وصفه، فلا تسري مدة العدول
        ونتحمل نحن تكلفة الشحن. إذا لاحظت تلفًا عند الاستلام،{" "}
        <strong>لا تستلم الطرد</strong> واطلب من مندوب الشحن تحرير محضر.
      </p>

      <h2>كيفية الإرجاع</h2>
      <ol>
        <li>
          افتح الطلب من صفحة <Link href={href("/hesabim/siparislerim")}>طلباتي</Link>.
        </li>
        <li>اضغط على &quot;طلب الإرجاع&quot; واكتب السبب.</li>
        <li>تتم مراجعة طلبك وإرسال تعليمات الشحن إليك.</li>
        <li>تبدأ عملية الاسترداد بعد وصول المنتج إلينا وفحصه.</li>
      </ol>

      <h2>استرداد المبلغ</h2>
      <p>
        بعد الموافقة على الإرجاع، يُرد المبلغ بطريقة الدفع المستخدمة في الطلب.
        إذا دفعت بالبطاقة، يُعاد المبلغ إلى بطاقتك؛ وقد يستغرق ظهوره{" "}
        <strong>من 3 إلى 10 أيام عمل</strong> حسب مصرفك.
      </p>
      <p>
        إذا استخدمت قسيمة، يُحسب المبلغ المسترد على أساس المبلغ المدفوع فعليًا
        بعد الخصم. وإذا أُرجع الطلب بالكامل، تُستعاد القسيمة.
      </p>

      <h2>الاستبدال</h2>
      <p>
        بدلًا من الاستبدال المباشر نعتمد عملية الإرجاع: بعد اكتمال الإرجاع يمكنك
        طلب المنتج الذي تريده من جديد، تجنبًا لأي التباس في المخزون والأسعار.
      </p>

      <h2>تكلفة شحن الإرجاع</h2>
      <p>
        في حالات الإرجاع ضمن حق العدول يتحمل المشتري تكلفة الشحن، وفي حالة
        المنتجات التالفة أو المعيبة يتحملها البائع.
      </p>

      <p>
        لأي استفسار <Link href={href("/iletisim")}>راسلنا</Link>.
      </p>
    </>
  );
}

export const RETURNS_BODY: Record<Locale, (props: BodyProps) => React.ReactNode> = {
  tr: Tr,
  en: En,
  ru: Ru,
  ar: Ar,
};
