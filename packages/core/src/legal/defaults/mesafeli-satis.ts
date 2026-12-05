import type { LegalLocale } from "../registry";

// ============================================================
//  MESAFELI SATIS SOZLESMESI — MADDE 7 (varsayilan metin)
//
//  Odeme sayfasinda onaylanmasi ZORUNLU. Metin siparis
//  akisinin gercek davranisiyla tutarli olmali.
//
//  UYARI: Saglam bir taslaktir, hukuki onayli son metin
//  DEGILDIR. Yayindan once avukat/mali musavir incelemesi
//  gerekir; son metin panelden girilir.
// ============================================================

const tr = `## 1. Taraflar

### Satıcı

- **Unvan:** {{SIRKET_UNVANI}}
- **Adres:** {{SIRKET_ADRESI}}
- **E-posta:** {{SIRKET_EPOSTA}}
- **Telefon:** {{SIRKET_TELEFON}}

Tam kurumsal bilgiler [satıcı bilgileri sayfasındadır](/satici-bilgileri).

### Alıcı

Sipariş sırasında verdiğiniz ad, adres ve iletişim bilgileri esas alınır. Bu bilgiler sipariş onayında ve fatura üzerinde yer alır.

## 2. Sözleşmenin konusu

Bu sözleşme, alıcının satıcıya ait internet sitesinden elektronik ortamda sipariş verdiği ürünlerin satışı ve teslimi ile tarafların hak ve yükümlülüklerini düzenler. 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği hükümleri uygulanır.

## 3. Ürün ve bedel

Sipariş edilen ürünlerin adı, adedi, birim fiyatı, kargo ücreti, varsa indirim tutarı ve ödenecek toplam bedel, sipariş özetinde ve sipariş onay e-postasında yer alır.

Fiyatlara KDV dâhildir. Ödeme sayfasında gösterilen tutar nihai tutardır; sonradan ek ücret talep edilmez.

## 4. Ödeme

- **Kredi kartı:** Ödemeler iyzico altyapısı üzerinden 3D Secure ile alınır. Kart bilgileri satıcı sisteminde saklanmaz.
- **Havale / EFT:** Sipariş, ödeme satıcı hesabında görüldükten sonra hazırlanmaya başlar. Açıklamaya sipariş numarası yazılmalıdır.

Ödemenin gerçekleşmemesi hâlinde satıcı, siparişi iptal etme hakkını saklı tutar.

## 5. Teslimat

Ürünler, sipariş sırasında bildirilen adrese kargo ile teslim edilir. Teslimat Türkiye ve yurt dışındaki adreslere yapılabilir.

{{TESLIMAT_SURESI}}

- Kargo ücreti ödeme sayfasındaki sipariş özetinde belirtilir.
- Türkiye içi standart kargo ücreti: {{KARGO_UCRETI}} TL
- Türkiye içinde {{UCRETSIZ_KARGO_ESIGI}} TL ve üzeri siparişlerde kargo ücretsizdir.
- Yurt dışı teslimatlarda kargo ücreti teslimat ülkesine göre belirlenir; güncel ücretler [kargo ve teslimat sayfasındadır](/kargo-teslimat).

Teslimat süresi, sipariş onayından itibaren en geç otuz gündür. Öngörülemeyen durumlarda alıcı bilgilendirilir ve dilerse siparişini iptal edebilir.

Alıcı, teslim sırasında paketi kontrol etmekle yükümlüdür. Hasarlı paket teslim alınmamalı ve kargo görevlisine tutanak tutturulmalıdır.

## 6. Cayma hakkı

Alıcı, ürünü teslim aldığı tarihten itibaren **on dört gün** içinde hiçbir gerekçe göstermeksizin ve cezai şart ödemeksizin sözleşmeden cayabilir.

Cayma bildirimi, hesaptaki sipariş detay sayfasından veya yazılı olarak iletilebilir. Ürün, kullanılmamış ve orijinal ambalajıyla iade edilmelidir.

Cayma hakkının kullanılması hâlinde ödenen bedel, ürünün satıcıya ulaşmasından itibaren on dört gün içinde iade edilir. İade, ödemenin yapıldığı yöntemle gerçekleştirilir.

## 7. Cayma hakkının kullanılamayacağı hâller

Mevzuat gereği aşağıdaki ürünlerde cayma hakkı kullanılamaz:

- Alıcının istekleri doğrultusunda kişiye özel hazırlanan ürünler (atölye siparişleri ve özel tasarım gövdeler).
- Ambalajı açılmış olması hâlinde iadesi sağlık ve hijyen açısından uygun olmayan ürünler (ağızlık, marpuç ucu vb.).
- Tesliminden sonra başka ürünlerle karışan ve doğası gereği ayrıştırılması mümkün olmayan ürünler.

Ayrıntılar için [iade sayfamıza](/iade-degisim) bakabilirsiniz.

## 8. Ayıplı ürün

Ürünün ayıplı olması hâlinde alıcı; sözleşmeden dönme, bedel indirimi, ücretsiz onarım veya ürünün ayıpsız misliyle değiştirilmesi haklarından birini kullanabilir. Bu hâlde kargo masrafı satıcıya aittir.

## 9. Kişisel verilerin korunması

Alıcının kişisel verileri, siparişin ifası ve yasal yükümlülüklerin yerine getirilmesi amacıyla işlenir. Ayrıntılı bilgi [KVKK aydınlatma metnindedir](/kvkk).

## 10. Uyuşmazlıkların çözümü

Bu sözleşmeden doğan uyuşmazlıklarda, Ticaret Bakanlığınca ilan edilen parasal sınırlar dâhilinde Tüketici Hakem Heyetleri; bu sınırların üzerindeki uyuşmazlıklarda Tüketici Mahkemeleri yetkilidir.

## 11. Yürürlük

Alıcı, siparişi onaylamakla bu sözleşmenin tüm koşullarını kabul etmiş sayılır. Sözleşme, siparişin onaylandığı tarihte yürürlüğe girer.
`;

const en = `## 1. Parties

### Seller

- **Company name:** {{SIRKET_UNVANI}}
- **Address:** {{SIRKET_ADRESI}}
- **Email:** {{SIRKET_EPOSTA}}
- **Phone:** {{SIRKET_TELEFON}}

Full company details are on the [seller information page](/satici-bilgileri).

### Buyer

The name, address and contact details you provide when ordering are used. They appear on the order confirmation and on the invoice.

## 2. Subject of the contract

This contract governs the sale and delivery of products ordered electronically by the buyer from the seller's website, and the rights and obligations of the parties. The provisions of Turkish Consumer Protection Law No. 6502 and the Distance Contracts Regulation apply.

## 3. Products and price

The name, quantity and unit price of the ordered products, the shipping fee, any discount and the total amount payable are shown in the order summary and in the order confirmation email.

Prices include VAT. The amount shown on the checkout page is final; no extra charges are requested afterwards.

## 4. Payment

- **Credit card:** Payments are taken through the iyzico infrastructure with 3D Secure. Card details are not stored in the seller's system.
- **Bank transfer:** The order is prepared once the payment appears in the seller's account. The order number must be written in the transfer description.

If payment is not completed, the seller reserves the right to cancel the order.

## 5. Delivery

Products are delivered by courier to the address given when ordering. Delivery is available to addresses in Türkiye and abroad.

- The shipping fee is shown in the order summary on the checkout page.
- Standard shipping fee within Türkiye: ₺{{KARGO_UCRETI}}
- Within Türkiye, shipping is free on orders of ₺{{UCRETSIZ_KARGO_ESIGI}} or more.
- For international delivery the shipping fee depends on the destination country; current fees are on the [shipping and delivery page](/kargo-teslimat).

Delivery takes no longer than thirty days from order confirmation. In unforeseen circumstances the buyer is informed and may cancel the order if they wish.

The buyer must check the package on delivery. A damaged package should not be accepted and a report should be drawn up with the courier.

## 6. Right of withdrawal

The buyer may withdraw from the contract within **fourteen days** of receiving the product, without giving any reason and without paying any penalty.

The withdrawal notice can be sent from the order detail page in the account or in writing. The product must be returned unused and in its original packaging.

If the right of withdrawal is exercised, the amount paid is refunded within fourteen days of the product reaching the seller, using the original payment method.

## 7. Cases where withdrawal does not apply

By law, the right of withdrawal cannot be exercised for:

- Products personalised according to the buyer's requests (atelier orders and custom-designed bodies).
- Products whose return is unsuitable for health and hygiene reasons once the packaging is opened (mouthpieces, hose tips, etc.).
- Products that, after delivery, are mixed with other products and by nature cannot be separated.

For details, see our [returns page](/iade-degisim).

## 8. Defective products

If a product is defective, the buyer may choose to withdraw from the contract, request a price reduction, free repair or replacement with a non-defective equivalent. In this case shipping costs are borne by the seller.

## 9. Protection of personal data

The buyer's personal data is processed to perform the order and to fulfil legal obligations. Details are in the [KVKK information notice](/kvkk).

## 10. Dispute resolution

For disputes arising from this contract, Consumer Arbitration Committees have jurisdiction within the monetary limits announced by the Turkish Ministry of Trade; above these limits, Consumer Courts have jurisdiction.

## 11. Entry into force

By confirming the order, the buyer is deemed to have accepted all terms of this contract. The contract enters into force on the date the order is confirmed.
`;

const ru = `## 1. Стороны

### Продавец

- **Наименование:** {{SIRKET_UNVANI}}
- **Адрес:** {{SIRKET_ADRESI}}
- **Почта:** {{SIRKET_EPOSTA}}
- **Телефон:** {{SIRKET_TELEFON}}

Полные сведения о компании — на [странице информации о продавце](/satici-bilgileri).

### Покупатель

Используются имя, адрес и контактные данные, указанные при оформлении заказа. Они приводятся в подтверждении заказа и в счёте.

## 2. Предмет договора

Настоящий договор регулирует продажу и доставку товаров, заказанных покупателем в электронной форме на сайте продавца, а также права и обязанности сторон. Применяются положения Закона Турции № 6502 о защите прав потребителей и Положения о дистанционных договорах.

## 3. Товар и цена

Наименование, количество и цена товаров, стоимость доставки, скидка (если есть) и итоговая сумма к оплате указываются в сводке заказа и в письме с подтверждением.

Цены включают НДС. Сумма на странице оплаты является окончательной; дополнительные платежи потом не запрашиваются.

## 4. Оплата

- **Банковская карта:** оплата принимается через платформу iyzico с 3D Secure. Данные карты не хранятся в системе продавца.
- **Банковский перевод:** заказ начинают готовить после поступления платежа на счёт продавца. В назначении платежа нужно указать номер заказа.

Если оплата не поступила, продавец вправе отменить заказ.

## 5. Доставка

Товары доставляются курьерской службой по адресу, указанному при заказе. Доставка возможна по Турции и за рубеж.

- Стоимость доставки указывается в сводке заказа на странице оплаты.
- Стандартная стоимость доставки по Турции: ₺{{KARGO_UCRETI}}
- По Турции при заказе от ₺{{UCRETSIZ_KARGO_ESIGI}} доставка бесплатна.
- При международной доставке стоимость зависит от страны назначения; актуальные тарифы — на [странице доставки](/kargo-teslimat).

Срок доставки — не более тридцати дней с момента подтверждения заказа. При непредвиденных обстоятельствах покупатель уведомляется и при желании может отменить заказ.

Покупатель обязан проверить посылку при получении. Повреждённую посылку принимать не следует; необходимо составить акт с курьером.

## 6. Право на отказ

Покупатель может отказаться от договора в течение **четырнадцати дней** с момента получения товара без объяснения причин и без уплаты неустойки.

Уведомление об отказе можно отправить со страницы заказа в аккаунте или в письменной форме. Товар должен быть возвращён неиспользованным и в оригинальной упаковке.

При отказе уплаченная сумма возвращается в течение четырнадцати дней с момента получения товара продавцом тем же способом, которым была произведена оплата.

## 7. Случаи, когда право на отказ не применяется

По закону право на отказ не распространяется на:

- Товары, изготовленные индивидуально по пожеланиям покупателя (заказы мастерской и корпуса индивидуального дизайна).
- Товары, возврат которых после вскрытия упаковки недопустим по соображениям здоровья и гигиены (мундштуки, наконечники шлангов и т. п.).
- Товары, которые после доставки смешиваются с другими и по своей природе не могут быть разделены.

Подробности — на [странице возврата](/iade-degisim).

## 8. Товар с недостатками

Если товар имеет недостатки, покупатель вправе отказаться от договора, потребовать снижения цены, бесплатного ремонта или замены на товар без недостатков. В этом случае расходы на доставку несёт продавец.

## 9. Защита персональных данных

Персональные данные покупателя обрабатываются для исполнения заказа и выполнения требований закона. Подробности — в [уведомлении KVKK](/kvkk).

## 10. Разрешение споров

Споры по настоящему договору рассматриваются потребительскими арбитражными комиссиями в пределах денежных лимитов, установленных Министерством торговли Турции; споры сверх этих лимитов — потребительскими судами.

## 11. Вступление в силу

Подтверждая заказ, покупатель принимает все условия настоящего договора. Договор вступает в силу в день подтверждения заказа.
`;

const ar = `## 1. الأطراف

### البائع

- **الاسم التجاري:** {{SIRKET_UNVANI}}
- **العنوان:** {{SIRKET_ADRESI}}
- **البريد الإلكتروني:** {{SIRKET_EPOSTA}}
- **الهاتف:** {{SIRKET_TELEFON}}

تتوفر بيانات الشركة الكاملة في [صفحة معلومات البائع](/satici-bilgileri).

### المشتري

تُعتمد بيانات الاسم والعنوان والتواصل التي تقدمها عند الطلب، وتظهر في تأكيد الطلب وعلى الفاتورة.

## 2. موضوع العقد

ينظّم هذا العقد بيع وتسليم المنتجات التي يطلبها المشتري إلكترونيًا من موقع البائع، وحقوق الطرفين والتزاماتهما. وتُطبَّق أحكام قانون حماية المستهلك التركي رقم 6502 ولائحة العقود عن بُعد.

## 3. المنتج والسعر

يظهر اسم المنتجات المطلوبة وكميتها وسعر الوحدة ورسوم الشحن وقيمة الخصم إن وُجد والمبلغ الإجمالي المستحق في ملخص الطلب وفي رسالة تأكيد الطلب.

الأسعار شاملة ضريبة القيمة المضافة. المبلغ الظاهر في صفحة الدفع نهائي، ولا تُطلب رسوم إضافية لاحقًا.

## 4. الدفع

- **البطاقة الائتمانية:** يتم الدفع عبر منصة iyzico بتقنية 3D Secure. لا تُخزَّن بيانات البطاقة في نظام البائع.
- **الحوالة البنكية:** يبدأ تجهيز الطلب بعد ظهور المبلغ في حساب البائع. يجب كتابة رقم الطلب في وصف الحوالة.

في حال عدم إتمام الدفع، يحتفظ البائع بحق إلغاء الطلب.

## 5. التوصيل

تُسلَّم المنتجات عبر شركة الشحن إلى العنوان المحدد عند الطلب. يتوفر التوصيل إلى العناوين داخل تركيا وخارجها.

- تظهر رسوم الشحن في ملخص الطلب بصفحة الدفع.
- رسوم الشحن القياسية داخل تركيا: ₺{{KARGO_UCRETI}}
- داخل تركيا، الشحن مجاني للطلبات بقيمة ₺{{UCRETSIZ_KARGO_ESIGI}} فأكثر.
- في التوصيل الدولي تُحدَّد رسوم الشحن حسب دولة الوصول؛ الرسوم الحالية في [صفحة الشحن والتوصيل](/kargo-teslimat).

لا تتجاوز مدة التوصيل ثلاثين يومًا من تأكيد الطلب. وفي الظروف غير المتوقعة يُبلَّغ المشتري ويمكنه إلغاء طلبه إن رغب.

على المشتري فحص الطرد عند التسليم. لا ينبغي استلام الطرد التالف، ويجب تحرير محضر مع مندوب الشحن.

## 6. حق العدول

يحق للمشتري العدول عن العقد خلال **أربعة عشر يومًا** من تاريخ استلام المنتج دون إبداء أي سبب ودون دفع أي غرامة.

يمكن إرسال إشعار العدول من صفحة تفاصيل الطلب في الحساب أو كتابيًا. يجب إرجاع المنتج غير مستخدم وفي عبوته الأصلية.

عند ممارسة حق العدول، يُعاد المبلغ المدفوع خلال أربعة عشر يومًا من وصول المنتج إلى البائع، وبنفس طريقة الدفع.

## 7. الحالات التي لا يسري فيها حق العدول

وفقًا للقانون، لا يسري حق العدول على:

- المنتجات المُعدّة خصيصًا وفق طلبات المشتري (طلبات الورشة والأجسام ذات التصميم الخاص).
- المنتجات التي لا يصح إرجاعها لأسباب صحية وتتعلق بالنظافة بعد فتح عبوتها (المباسم، أطراف الخراطيم وما شابه).
- المنتجات التي تختلط بعد تسليمها بمنتجات أخرى ولا يمكن فصلها بطبيعتها.

للتفاصيل راجع [صفحة الإرجاع](/iade-degisim).

## 8. المنتج المعيب

إذا كان المنتج معيبًا، يحق للمشتري اختيار أحد الحقوق التالية: فسخ العقد، أو تخفيض السعر، أو الإصلاح المجاني، أو استبدال المنتج بمثيل سليم. وفي هذه الحالة يتحمل البائع تكاليف الشحن.

## 9. حماية البيانات الشخصية

تُعالَج البيانات الشخصية للمشتري لتنفيذ الطلب والوفاء بالالتزامات القانونية. التفاصيل في [إشعار KVKK](/kvkk).

## 10. تسوية النزاعات

في النزاعات الناشئة عن هذا العقد، تختص هيئات تحكيم المستهلك ضمن الحدود المالية التي تعلنها وزارة التجارة التركية، وتختص محاكم المستهلك بما يتجاوز هذه الحدود.

## 11. سريان العقد

بتأكيد الطلب يُعدّ المشتري قد قبل جميع شروط هذا العقد. ويسري العقد من تاريخ تأكيد الطلب.
`;

export const MESAFELI_SATIS_DEFAULT: Record<LegalLocale, string> = { tr, en, ru, ar };
