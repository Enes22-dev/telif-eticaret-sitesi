import Link from "next/link";
import type { Locale } from "@/i18n/config";

// ============================================================
//  KARGO & TESLIMAT — DIL BAZLI GOVDE
//
//  Ucret/esik/sure panelden gelir (getPublicSettings).
//  SHIPPING_DURATION serbest metindir ve yonetici tarafindan
//  Turkce yazilir; diger dillerde genel bir cumle gosterilir.
// ============================================================

export type IntlRateView = {
  /** Ulke adi (sunucuda, sayfanin dilinde) veya null = diger tum ulkeler. */
  country: string | null;
  fee: string;
  threshold: string | null;
};

type BodyProps = {
  href: (path: string) => string;
  fee?: string;
  threshold?: string;
  duration?: string;
  /** Panelden girilen yurt disi ucretleri (Kargo Ücretleri). */
  intlRates: IntlRateView[];
};

// ------------------------------------------------------------
//  YURT DISI UCRET LISTESI — dort dilde ortak yapi
// ------------------------------------------------------------

const INTL_TEXT = {
  tr: {
    title: "Yurt dışı kargo ücretleri",
    others: "Diğer tüm ülkeler",
    free: (v: string) => `${v} TL ve üzeri siparişlerde ücretsiz`,
    money: (v: string) => `${v} TL`,
    note: "Kargo ücreti ödeme adımında teslimat adresinin ülkesine göre hesaplanır.",
  },
  en: {
    title: "International shipping fees",
    others: "All other countries",
    free: (v: string) => `free on orders of ₺${v} or more`,
    money: (v: string) => `₺${v}`,
    note: "The shipping fee is calculated at checkout based on the delivery country.",
  },
  ru: {
    title: "Стоимость международной доставки",
    others: "Все остальные страны",
    free: (v: string) => `бесплатно при заказе от ₺${v}`,
    money: (v: string) => `₺${v}`,
    note: "Стоимость доставки рассчитывается при оформлении заказа по стране доставки.",
  },
  ar: {
    title: "رسوم الشحن الدولي",
    others: "جميع الدول الأخرى",
    free: (v: string) => `مجاني للطلبات بقيمة ₺${v} فأكثر`,
    money: (v: string) => `₺${v}`,
    note: "تُحتسب رسوم الشحن عند الدفع حسب دولة التوصيل.",
  },
} as const;

function IntlRates({ locale, rates }: { locale: Locale; rates: IntlRateView[] }) {
  if (rates.length === 0) return null;
  const x = INTL_TEXT[locale];
  return (
    <>
      <h3>{x.title}</h3>
      <ul>
        {rates.map((r) => (
          <li key={r.country ?? "*"}>
            <strong>{r.country ?? x.others}:</strong> {x.money(r.fee)}
            {r.threshold ? ` — ${x.free(r.threshold)}` : ""}
          </li>
        ))}
      </ul>
      <p>{x.note}</p>
    </>
  );
}

function Tr({ href, fee, threshold, duration, intlRates }: BodyProps) {
  return (
    <>
      <h2>Kargo ücreti</h2>

      {fee || threshold ? (
        <ul>
          {fee && (
            <li>
              Standart kargo ücreti: <strong>{fee} TL</strong>
            </li>
          )}
          {threshold && (
            <li>
              <strong>{threshold} TL</strong> ve üzeri siparişlerde kargo{" "}
              <strong>ücretsizdir</strong>.
            </li>
          )}
        </ul>
      ) : (
        <p>Kargo ücreti sipariş özetinde gösterilir.</p>
      )}

      <p>
        Kargo ücreti ödeme sayfasında, siparişi onaylamadan önce net olarak
        gösterilir. Sonradan ek ücret talep edilmez.
      </p>

      <h2>Teslimat bölgeleri</h2>
      <p>
        Türkiye&apos;nin her yerine ve yurt dışına teslimat yapıyoruz. Yurt dışı
        gönderimlerde gümrük vergisi ve harçlar alıcı ülkenin mevzuatına göre
        alıcıya ait olabilir.
      </p>

      <IntlRates locale="tr" rates={intlRates} />

      <h2>Teslimat süresi</h2>
      <p>
        {duration
          ? duration
          : "Siparişleriniz ödeme onayından sonra hazırlanır ve kargoya verilir."}
      </p>
      <p>
        Hazırlık süresi ürüne göre değişebilir. Özel sipariş ve atölye
        ürünlerinde üretim süresi ayrıca bildirilir.
      </p>

      <h2>Sipariş aşamaları</h2>
      <ol>
        <li>
          <strong>Ödeme alındı</strong> — Siparişiniz sisteme düştü.
        </li>
        <li>
          <strong>Hazırlanıyor</strong> — Ürünleriniz paketleniyor.
        </li>
        <li>
          <strong>Kargoya verildi</strong> — Takip numaranız e-posta ile
          gönderilir.
        </li>
        <li>
          <strong>Teslim edildi</strong> — Sipariş tamamlandı.
        </li>
      </ol>

      <p>
        Her aşamada e-posta ile bilgilendirilirsiniz. Bu bildirimler zorunlu
        sipariş bilgilendirmesidir; pazarlama izinlerinizden bağımsızdır.
      </p>

      <h2>Sipariş takibi</h2>
      <p>
        Siparişinizin durumunu{" "}
        <Link href={href("/hesabim/siparislerim")}>hesabınızdan</Link> veya sipariş
        numaranız ve e-posta adresinizle{" "}
        <Link href={href("/siparis-takip")}>sipariş takip sayfasından</Link>{" "}
        görebilirsiniz.
      </p>

      <h2>Teslimat sırasında dikkat</h2>
      <ul>
        <li>
          Paketi teslim alırken <strong>hasar kontrolü yapın</strong>. Hasarlı
          görünen paketi kargo görevlisi yanındayken açın.
        </li>
        <li>
          Hasar varsa <strong>teslim almayın</strong> ve tutanak tutturun.
          Tutanaksız hasar bildirimlerinde işlem yapmak zorlaşır.
        </li>
        <li>
          Kargo firması adrese iki kez uğrar; bulunamadığınızda paket şubede
          bekletilir.
        </li>
      </ul>

      <h2>Havale ile ödeme</h2>
      <p>
        Havale/EFT ile ödeme yaptıysanız siparişiniz, ödeme banka hesabımızda
        görüldükten sonra hazırlanmaya başlar. Açıklama kısmına sipariş
        numaranızı yazmayı unutmayın.
      </p>
    </>
  );
}

function En({ href, fee, threshold, intlRates }: BodyProps) {
  return (
    <>
      <h2>Shipping fee</h2>

      {fee || threshold ? (
        <ul>
          {fee && (
            <li>
              Standard shipping fee: <strong>₺{fee}</strong>
            </li>
          )}
          {threshold && (
            <li>
              Shipping is <strong>free</strong> on orders of{" "}
              <strong>₺{threshold}</strong> or more.
            </li>
          )}
        </ul>
      ) : (
        <p>The shipping fee is shown in the order summary.</p>
      )}

      <p>
        The shipping fee is shown clearly on the checkout page before you
        confirm your order. No extra charges are requested afterwards.
      </p>

      <h2>Delivery areas</h2>
      <p>
        We deliver everywhere in Türkiye and worldwide. For international
        shipments, customs duties and fees may be payable by the recipient
        according to the destination country&apos;s regulations.
      </p>

      <IntlRates locale="en" rates={intlRates} />

      <h2>Delivery time</h2>
      <p>Your order is prepared and shipped after the payment is confirmed.</p>
      <p>
        Preparation time may vary by product. For special orders and atelier
        products, the production time is communicated separately.
      </p>

      <h2>Order stages</h2>
      <ol>
        <li>
          <strong>Payment received</strong> — Your order is in our system.
        </li>
        <li>
          <strong>Preparing</strong> — Your products are being packed.
        </li>
        <li>
          <strong>Shipped</strong> — Your tracking number is sent by email.
        </li>
        <li>
          <strong>Delivered</strong> — The order is complete.
        </li>
      </ol>

      <p>
        You are notified by email at every stage. These are required order
        notifications and are independent of your marketing preferences.
      </p>

      <h2>Order tracking</h2>
      <p>
        You can see your order status{" "}
        <Link href={href("/hesabim/siparislerim")}>in your account</Link> or on the{" "}
        <Link href={href("/siparis-takip")}>order tracking page</Link> using your
        order number and email address.
      </p>

      <h2>On delivery</h2>
      <ul>
        <li>
          <strong>Check for damage</strong> when receiving the package. Open a
          package that looks damaged while the courier is present.
        </li>
        <li>
          If there is damage, <strong>do not accept the package</strong> and have
          a report drawn up. Damage claims without a report are harder to process.
        </li>
        <li>
          The courier visits the address twice; if you are not available, the
          package is held at the branch.
        </li>
      </ul>

      <h2>Paying by bank transfer</h2>
      <p>
        If you paid by bank transfer, your order is prepared once the payment
        appears in our bank account. Don&apos;t forget to include your order
        number in the transfer description.
      </p>
    </>
  );
}

function Ru({ href, fee, threshold, intlRates }: BodyProps) {
  return (
    <>
      <h2>Стоимость доставки</h2>

      {fee || threshold ? (
        <ul>
          {fee && (
            <li>
              Стандартная стоимость доставки: <strong>₺{fee}</strong>
            </li>
          )}
          {threshold && (
            <li>
              При заказе от <strong>₺{threshold}</strong> доставка{" "}
              <strong>бесплатна</strong>.
            </li>
          )}
        </ul>
      ) : (
        <p>Стоимость доставки указывается в сводке заказа.</p>
      )}

      <p>
        Стоимость доставки чётко показывается на странице оплаты до подтверждения
        заказа. Дополнительные платежи потом не запрашиваются.
      </p>

      <h2>Регионы доставки</h2>
      <p>
        Мы доставляем по всей Турции и по всему миру. При международной
        доставке таможенные пошлины и сборы могут оплачиваться получателем
        согласно законодательству страны назначения.
      </p>

      <IntlRates locale="ru" rates={intlRates} />

      <h2>Сроки доставки</h2>
      <p>Заказ готовится и передаётся в доставку после подтверждения оплаты.</p>
      <p>
        Время подготовки зависит от товара. Для заказов под заказ и изделий
        мастерской срок изготовления сообщается отдельно.
      </p>

      <h2>Этапы заказа</h2>
      <ol>
        <li>
          <strong>Оплачен</strong> — заказ поступил в систему.
        </li>
        <li>
          <strong>Готовится</strong> — товары упаковываются.
        </li>
        <li>
          <strong>Отправлен</strong> — трек-номер приходит на почту.
        </li>
        <li>
          <strong>Доставлен</strong> — заказ завершён.
        </li>
      </ol>

      <p>
        На каждом этапе вы получаете письмо. Это обязательные уведомления о
        заказе, они не зависят от ваших маркетинговых настроек.
      </p>

      <h2>Отслеживание заказа</h2>
      <p>
        Статус заказа можно посмотреть{" "}
        <Link href={href("/hesabim/siparislerim")}>в аккаунте</Link> или на{" "}
        <Link href={href("/siparis-takip")}>странице отслеживания</Link> по номеру
        заказа и адресу почты.
      </p>

      <h2>При получении</h2>
      <ul>
        <li>
          <strong>Проверьте упаковку</strong> при получении. Если посылка
          выглядит повреждённой, вскройте её в присутствии курьера.
        </li>
        <li>
          При повреждении <strong>не принимайте посылку</strong> и составьте акт.
          Без акта рассмотреть претензию сложнее.
        </li>
        <li>
          Курьер приезжает дважды; если вас не будет на месте, посылка будет
          ждать в отделении.
        </li>
      </ul>

      <h2>Оплата банковским переводом</h2>
      <p>
        Если вы оплатили переводом, заказ начнут готовить после поступления
        платежа на наш счёт. Не забудьте указать номер заказа в назначении
        платежа.
      </p>
    </>
  );
}

function Ar({ href, fee, threshold, intlRates }: BodyProps) {
  return (
    <>
      <h2>رسوم الشحن</h2>

      {fee || threshold ? (
        <ul>
          {fee && (
            <li>
              رسوم الشحن القياسية: <strong>₺{fee}</strong>
            </li>
          )}
          {threshold && (
            <li>
              الشحن <strong>مجاني</strong> للطلبات بقيمة{" "}
              <strong>₺{threshold}</strong> فأكثر.
            </li>
          )}
        </ul>
      ) : (
        <p>تظهر رسوم الشحن في ملخص الطلب.</p>
      )}

      <p>
        تظهر رسوم الشحن بوضوح في صفحة الدفع قبل تأكيد الطلب، ولا تُطلب أي رسوم
        إضافية لاحقًا.
      </p>

      <h2>مناطق التوصيل</h2>
      <p>
        نقوم بالتوصيل إلى جميع أنحاء تركيا وإلى كل دول العالم. في الشحنات
        الدولية، قد يتحمل المستلم الرسوم الجمركية والضرائب وفق أنظمة بلد
        الوصول.
      </p>

      <IntlRates locale="ar" rates={intlRates} />

      <h2>مدة التوصيل</h2>
      <p>يُجهَّز طلبك ويُشحن بعد تأكيد الدفع.</p>
      <p>
        قد تختلف مدة التجهيز حسب المنتج. بالنسبة للطلبات الخاصة ومنتجات الورشة،
        تُبلَّغ مدة الإنتاج بشكل منفصل.
      </p>

      <h2>مراحل الطلب</h2>
      <ol>
        <li>
          <strong>تم الدفع</strong> — دخل طلبك النظام.
        </li>
        <li>
          <strong>قيد التجهيز</strong> — تُغلَّف منتجاتك.
        </li>
        <li>
          <strong>تم الشحن</strong> — يُرسل رقم التتبع بالبريد الإلكتروني.
        </li>
        <li>
          <strong>تم التسليم</strong> — اكتمل الطلب.
        </li>
      </ol>

      <p>
        نُبلغك بالبريد الإلكتروني في كل مرحلة. هذه إشعارات ضرورية للطلب ولا
        ترتبط بتفضيلاتك التسويقية.
      </p>

      <h2>تتبع الطلب</h2>
      <p>
        يمكنك متابعة حالة طلبك{" "}
        <Link href={href("/hesabim/siparislerim")}>من حسابك</Link> أو من{" "}
        <Link href={href("/siparis-takip")}>صفحة تتبع الطلب</Link> باستخدام رقم
        الطلب وبريدك الإلكتروني.
      </p>

      <h2>عند الاستلام</h2>
      <ul>
        <li>
          <strong>افحص الطرد</strong> عند استلامه. افتح الطرد الذي يبدو تالفًا
          بحضور مندوب الشحن.
        </li>
        <li>
          إذا وُجد تلف، <strong>لا تستلم الطرد</strong> واطلب تحرير محضر. يصعب
          التعامل مع بلاغات التلف دون محضر.
        </li>
        <li>
          تزور شركة الشحن العنوان مرتين؛ وإذا لم تكن موجودًا يُحفظ الطرد في
          الفرع.
        </li>
      </ul>

      <h2>الدفع بالحوالة البنكية</h2>
      <p>
        إذا دفعت بحوالة بنكية، يبدأ تجهيز طلبك بعد ظهور المبلغ في حسابنا
        البنكي. لا تنسَ كتابة رقم طلبك في وصف الحوالة.
      </p>
    </>
  );
}

export const SHIPPING_BODY: Record<Locale, (props: BodyProps) => React.ReactNode> = {
  tr: Tr,
  en: En,
  ru: Ru,
  ar: Ar,
};
