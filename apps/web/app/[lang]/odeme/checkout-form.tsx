"use client";

import Link from "next/link";
import { useEffect, useState, useActionState } from "react";
import type { CartWithDiscount } from "@/app/[lang]/sepet/coupon-actions";
import { startCheckoutAction, type CheckoutState } from "./actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  ODEME FORMU
//
//  MADDE 4.1 — Kart bilgileri SUNUCUMUZDA SAKLANMAZ.
//  Form alanlari iyzico'ya iletilir ve bellekten duser.
//  Bu bilesen kart verisini state'te tutmaz, localStorage'a
//  yazmaz, hicbir yerde onbelleklemez.
// ============================================================

type Address = {
  id: string;
  title: string;
  fullName: string;
  phone: string;
  city: string;
  country: string;
  /** Turkiye disindaki adreslerde ulke adi (sunucuda, musterinin dilinde). */
  countryName: string | null;
  district: string;
  neighborhood: string | null;
  fullAddress: string;
  isDefault: boolean;
};

const initial: CheckoutState = { status: "idle" };

const INSTALLMENTS = [1, 2, 3, 6, 9, 12];

export function CheckoutForm({
  cart,
  addresses,
  bankInfo,
  shippingByCountry,
}: {
  cart: CartWithDiscount;
  addresses: Address[];
  bankInfo: { iban: string; accountName: string } | null;
  /** Adres ulkesine gore kargo ve toplam (sunucuda hesaplandi). */
  shippingByCountry: Record<string, { shippingFee: string; grandTotal: string }>;
}) {
  const { t, href } = useI18n();
  const c = t.checkout;
  const [state, formAction, pending] = useActionState(
    startCheckoutAction,
    initial,
  );

  const [addressId, setAddressId] = useState(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "",
  );
  const selectedCountry = addresses.find((a) => a.id === addressId)?.country;
  const totals = (selectedCountry && shippingByCountry[selectedCountry]) || {
    shippingFee: cart.shippingFee,
    grandTotal: cart.grandTotal,
  };

  const [invoiceType, setInvoiceType] = useState<"INDIVIDUAL" | "CORPORATE">(
    "INDIVIDUAL",
  );
  const [paymentMethod, setPaymentMethod] = useState<"CARD" | "BANK_TRANSFER">(
    "CARD",
  );
  const [contractAccepted, setContractAccepted] = useState(false);

  /*
    IDEMPOTENCY ANAHTARI — MADDE 4.2

    Form ilk yuklendiginde BIR KEZ uretilir ve sabit kalir.
    Kullanici "Siparisi tamamla"ya iki kez basarsa veya ag
    koparsa ayni anahtar gider; sunucu ikinci istegi yeni
    siparis olarak DEGIL, mevcut siparis olarak doner.

    Her render'da yeniden uretilseydi koruma islevsiz kalirdi.
  */
    /*
    IDEMPOTENCY ANAHTARI — MADDE 4.2

    useState BASLATICI FONKSIYONU kullaniliyor: deger
    bilesenin ilk render'inda BIR KEZ uretilir ve sonraki
    render'larda yeniden hesaplanmaz.

    useEffect + setState yapilsaydi gereksiz bir render
    turu olusurdu; dogrudan crypto.randomUUID() yazilsaydi
    her render'da YENI anahtar uretilir ve koruma
    tamamen islevsiz kalirdi.
  */
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  /*
    3DS HTML'i gelince tam ekran gosterilir.

    Onceki hali "document.body.innerHTML = ''" ile React'in DOM
    agacini React'in HABERI OLMADAN siliyordu: React kendi fiber
    agacinin hala o dugumlere isaret ettigini saniyor, bir
    sonraki render'da (veya baska bir efekt tetiklenirse) o
    dugumleri bulamayip hataya dusebiliyordu. document.open/
    write/close TUM BELGEYI degistirir — React'in de parcasi
    oldugu belgeyi tamamen birakiyoruz; ortada React'in hala
    sahiplendigi yarim bir DOM parcasi kalmiyor.

    GUVENLIK NOTU — bu bir XSS onlemi DEGIL:
      - state.html kullanicidan gelmez; iyzico'nun sunucu-sunucu
        yanitindan gelir (bkz. actions.ts -> initialize3DS).
        "Kullanici girdisi" degildir.
      - proxy.ts'teki CSP (script-src 'nonce-...'
        'strict-dynamic') nonce'siz HICBIR satir ici script'in
        calismasina izin vermez — bu, hem eski (innerHTML) hem
        yeni (document.write) yontemde AYNI sekilde gecerlidir.
        Yani bu degisiklik XSS riskini azaltmiyor, CSP zaten
        onu kapatiyor; yalnizca React ile dogrudan DOM
        manipulasyonu arasindaki catismayi ortadan kaldiriyor.
      - Bankanin sayfasindaki olasi bir <script> ile otomatik
        gonderim CSP tarafindan zaten engellenir; bu yuzden
        formu KENDI (guvenilir, nonce'a tabi olmayan) kodumuzdan
        elle gonderiyoruz — bankanin script'ine bagimli degiliz.
  */
  useEffect(() => {
    if (state.status !== "3ds") return;

    const doc = document.open("text/html", "replace");
    doc.write(state.html);
    doc.close();

    const form = document.querySelector("form");
    if (form) form.submit();
  }, [state]);

  if (state.status === "bank_transfer") {
    return (
      <BankTransferResult
        orderNumber={state.orderNumber}
        grandTotal={state.grandTotal}
        bankInfo={bankInfo}
      />
    );
  }

  if (state.status === "3ds") {
    return (
      <div className="py-24 text-center">
        <p className="text-sm" style={{ color: "var(--c-muted)" }}>
          {c.redirectingToBank}
        </p>
      </div>
    );
  }

  const canSubmit =
    addressId !== "" && contractAccepted && idempotencyKey !== "";

  return (
    <form
      action={formAction}
      noValidate
      className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-10"
    >
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      <div className="flex flex-col gap-6">
        {state.status === "error" && (
          <p className="notice notice--error" role="alert">
            {state.message}
          </p>
        )}

        {/* ==================================================
            1. TESLIMAT ADRESI
            ================================================== */}
        <Section title={c.deliveryAddress} step={1}>
          {addresses.length === 0 ? (
            <div className="text-center">
              <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                {c.noAddress}
              </p>
              <Link
                href={`${href("/hesabim/adreslerim")}?donus=${href("/odeme")}`}
                className="c-btn c-btn--ghost mt-4"
              >
                {c.addAddress}
              </Link>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2.5">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    htmlFor={`addr-${a.id}`}
                    className="flex cursor-pointer gap-3 rounded-[3px] border p-3.5"
                    style={{
                      borderColor:
                        addressId === a.id
                          ? "var(--c-accent)"
                          : "var(--c-line)",
                      background:
                        addressId === a.id
                          ? "color-mix(in srgb, var(--c-accent) 7%, transparent)"
                          : "transparent",
                    }}
                  >
                    <input
                      id={`addr-${a.id}`}
                      type="radio"
                      name="addressId"
                      value={a.id}
                      checked={addressId === a.id}
                      onChange={() => setAddressId(a.id)}
                      className="check__box mt-0.5 rounded-full!"
                    />

                    <div className="min-w-0 text-sm">
                      <p style={{ color: "var(--c-ink)" }}>
                        {a.title}
                        {a.isDefault && (
                          <span
                            className="ms-2 text-[0.625rem] uppercase tracking-wider"
                            style={{ color: "var(--c-accent)" }}
                          >
                            {c.default}
                          </span>
                        )}
                      </p>
                      <p
                        className="mt-1 leading-relaxed"
                        style={{ color: "var(--c-muted)" }}
                      >
                        {a.fullName} · {a.phone}
                        <br />
                        {a.fullAddress}
                        <br />
                        {a.neighborhood ? `${a.neighborhood}, ` : ""}
                        {a.district} / {a.city}
                        {a.countryName && ` · ${a.countryName}`}
                      </p>
                    </div>
                  </label>
                ))}
              </div>

              <Link
                href={`${href("/hesabim/adreslerim")}?donus=${href("/odeme")}`}
                className="link-muted mt-3 inline-block"
              >
                + {c.addNewAddress}
              </Link>
            </>
          )}
        </Section>

        {/* ==================================================
            2. FATURA BILGILERI
            ================================================== */}
        <Section title={c.billing} step={2}>
          <div className="flex gap-2">
            <TypeButton
              active={invoiceType === "INDIVIDUAL"}
              onClick={() => setInvoiceType("INDIVIDUAL")}
              label={c.individual}
            />
            <TypeButton
              active={invoiceType === "CORPORATE"}
              onClick={() => setInvoiceType("CORPORATE")}
              label={c.corporate}
            />
          </div>

          <input type="hidden" name="invoiceType" value={invoiceType} />

          <div className="mt-5 flex flex-col gap-4">
            {invoiceType === "INDIVIDUAL" ? (
              <CheckoutField
                label={c.tcId}
                name="invoiceTcKimlik"
                inputMode="numeric"
                maxLength={11}
                hint={c.tcIdHint}
              />
            ) : (
              <>
                <CheckoutField
                  label={c.companyTitle}
                  name="invoiceTitle"
                  maxLength={200}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <CheckoutField
                    label={c.taxNumber}
                    name="invoiceTaxNumber"
                    inputMode="numeric"
                    maxLength={11}
                  />
                  <CheckoutField
                    label={c.taxOffice}
                    name="invoiceTaxOffice"
                    maxLength={100}
                  />
                </div>
              </>
            )}
          </div>
        </Section>

        {/* ==================================================
            3. ODEME YONTEMI
            ================================================== */}
        <Section title={c.paymentMethod} step={3}>
          <div className="flex gap-2">
            <TypeButton
              active={paymentMethod === "CARD"}
              onClick={() => setPaymentMethod("CARD")}
              label={c.creditCard}
            />
            <TypeButton
              active={paymentMethod === "BANK_TRANSFER"}
              onClick={() => setPaymentMethod("BANK_TRANSFER")}
              label={c.bankTransfer}
            />
          </div>

          <input type="hidden" name="paymentMethod" value={paymentMethod} />

          {paymentMethod === "CARD" ? (
            <div className="mt-5 flex flex-col gap-4">
              <CheckoutField
                label={c.cardHolder}
                name="cardHolderName"
                autoComplete="cc-name"
                maxLength={100}
              />

              <CheckoutField
                label={c.cardNumber}
                name="cardNumber"
                autoComplete="cc-number"
                inputMode="numeric"
                maxLength={19}
                placeholder="0000 0000 0000 0000"
              />

              <div className="grid grid-cols-3 gap-3">
                <CheckoutField
                  label={c.month}
                  name="expireMonth"
                  autoComplete="cc-exp-month"
                  inputMode="numeric"
                  maxLength={2}
                  placeholder="12"
                />
                <CheckoutField
                  label={c.year}
                  name="expireYear"
                  autoComplete="cc-exp-year"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="2030"
                />
                <CheckoutField
                  label="CVC"
                  name="cvc"
                  autoComplete="cc-csc"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="123"
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="installment">
                  {c.installment}
                </label>
                <select
                  id="installment"
                  name="installment"
                  className="field__input"
                  defaultValue={1}
                >
                  {INSTALLMENTS.map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? c.singlePayment : c.installments(n)}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
                {c.secureNotice}
              </p>
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-3">
              {bankInfo ? (
                <div
                  className="rounded-[3px] border p-4"
                  style={{ borderColor: "var(--c-line)" }}
                >
                  <p className="field__label">{c.accountHolder}</p>
                  <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
                    {bankInfo.accountName}
                  </p>

                  <p className="field__label mt-4">IBAN</p>
                  <p
                    className="mt-1 font-mono text-sm tracking-wide"
                    style={{ color: "var(--c-ink)" }}
                  >
                    {bankInfo.iban}
                  </p>
                </div>
              ) : (
                <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                  {c.bankInfoLater}
                </p>
              )}

              {/*
                MADDE 4.2 — Havale beyani siparisi ONAYLAMAZ.
                Musteri bunu bastan bilmeli; aksi halde
                "odedim ama kargolanmadi" sikayeti gelir.
              */}
              <p className="text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
                {c.transferNotice}
              </p>
            </div>
          )}
        </Section>
      </div>

      {/* ====================================================
          SIPARIS OZETI
          ==================================================== */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div
          className="flex flex-col gap-5 rounded-sm border p-5"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <h2 className="c-footer__title">{t.cart.summary}</h2>

          <ul className="flex flex-col gap-3">
            {cart.lines.map((line) => (
              <li key={line.itemId} className="flex gap-3 text-sm">
                <span
                  className="flex h-6 w-6 flex-none items-center justify-center rounded-full text-[0.625rem]"
                  style={{
                    background: "var(--c-bg)",
                    color: "var(--c-muted)",
                  }}
                >
                  {line.quantity}
                </span>
                <span className="min-w-0 flex-1 truncate" style={{ color: "var(--c-ink)" }}>
                  {line.productName}
                </span>
                <span className="flex-none" style={{ color: "var(--c-muted)" }}>
                  ₺{line.lineTotal}
                </span>
              </li>
            ))}
          </ul>

          <div className="h-px w-full" style={{ background: "var(--c-line)" }} />

          <dl className="flex flex-col gap-2.5 text-sm">
            <SummaryRow label={t.cart.subtotal} value={`₺${cart.subtotal}`} />
            {Number(cart.discount) > 0 && (
              <SummaryRow label={t.cart.discount} value={`−₺${cart.discount}`} accent />
            )}
            <SummaryRow
              label={t.cart.shipping}
              value={
                Number(totals.shippingFee) === 0
                  ? t.cart.free
                  : `₺${totals.shippingFee}`
              }
            />
          </dl>

          <div className="h-px w-full" style={{ background: "var(--c-line)" }} />

          <div className="flex items-baseline justify-between">
            <span className="text-sm" style={{ color: "var(--c-muted)" }}>
              {t.cart.total}
            </span>
            <span className="text-xl font-medium" style={{ color: "var(--c-ink)" }}>
              ₺{totals.grandTotal}
            </span>
          </div>

          {/* Siparis notu */}
          <div className="field">
            <label className="field__label" htmlFor="notes">
              {c.orderNote}
            </label>
            <textarea
              id="notes"
              name="notes"
              className="field__input"
              rows={2}
              maxLength={500}
              placeholder={c.orderNotePlaceholder}
            />
          </div>

          {/* MADDE 7 — Mesafeli satis sozlesmesi onayi ZORUNLU */}
          <label className="check" htmlFor="contract">
            <input
              id="contract"
              type="checkbox"
              className="check__box"
              checked={contractAccepted}
              onChange={(e) => setContractAccepted(e.target.checked)}
            />
            <span className="check__text">
              <Link
                href={href("/mesafeli-satis-sozlesmesi")}
                target="_blank"
                className="link-gold"
              >
                {c.contractLink}
              </Link>
              {c.contractAccept}
            </span>
          </label>

          <button
            type="submit"
            disabled={pending || !canSubmit}
            className="c-btn c-btn--solid w-full"
            style={
              pending || !canSubmit
                ? { opacity: 0.45, cursor: "not-allowed" }
                : undefined
            }
          >
            {pending ? t.common.processing : c.placeOrder}
          </button>

          <Link href={href("/sepet")} className="link-muted text-center">
            {c.backToCart}
          </Link>
        </div>
      </aside>
    </form>
  );
}

// ============================================================
//  YARDIMCI BILESENLER
// ============================================================

function Section({
  title,
  step,
  children,
}: {
  title: string;
  step: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-sm border p-5 sm:p-6"
      style={{ borderColor: "var(--c-line)", background: "var(--c-surface)" }}
    >
      <div className="mb-5 flex items-center gap-3">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full text-xs"
          style={{ background: "var(--c-accent)", color: "var(--c-bg)" }}
          aria-hidden="true"
        >
          {step}
        </span>
        <h2 className="c-footer__title">{title}</h2>
      </div>

      {children}
    </section>
  );
}

function TypeButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="c-btn flex-1 px-4! py-3! text-[0.75rem]!"
      style={{
        background: active ? "var(--c-accent)" : "transparent",
        color: active ? "var(--c-bg)" : "var(--c-ink)",
        borderColor: active ? "var(--c-accent)" : "var(--c-line)",
      }}
    >
      {label}
    </button>
  );
}

function CheckoutField({
  label,
  name,
  hint,
  ...rest
}: {
  label: string;
  name: string;
  hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} className="field__input" {...rest} />
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  );
}

function SummaryRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt style={{ color: "var(--c-muted)" }}>{label}</dt>
      <dd style={{ color: accent ? "var(--c-accent)" : "var(--c-ink)" }}>
        {value}
      </dd>
    </div>
  );
}

// ============================================================
//  HAVALE SONUC EKRANI
// ============================================================

function BankTransferResult({
  orderNumber,
  grandTotal,
  bankInfo,
}: {
  orderNumber: string;
  grandTotal: string;
  bankInfo: { iban: string; accountName: string } | null;
}) {
  const { t, href } = useI18n();
  const c = t.checkout;
  return (
    <div className="mx-auto max-w-lg py-12 text-center">
      <div
        className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
        style={{ background: "color-mix(in srgb, var(--c-accent) 16%, transparent)" }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>

      <h2
        className="font-display mt-6"
        style={{ fontSize: "1.5rem", fontWeight: 400, color: "var(--c-ink)" }}
      >
        {c.orderCreated}
      </h2>

      <p className="mt-3 text-sm" style={{ color: "var(--c-muted)" }}>
        {c.transferInstructions}
      </p>

      <div
        className="mt-6 rounded-sm border p-5 text-start"
        style={{ borderColor: "var(--c-line)", background: "var(--c-surface)" }}
      >
        <p className="field__label">{c.orderNumber}</p>
        <p
          className="mt-1 text-lg tracking-wider"
          style={{ color: "var(--c-accent)" }}
        >
          {orderNumber}
        </p>

        <p className="field__label mt-5">{c.amount}</p>
        <p className="mt-1 text-lg" style={{ color: "var(--c-ink)" }}>
          ₺{grandTotal}
        </p>

        {bankInfo && (
          <>
            <p className="field__label mt-5">{c.accountHolder}</p>
            <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
              {bankInfo.accountName}
            </p>

            <p className="field__label mt-4">IBAN</p>
            <p
              className="mt-1 font-mono text-sm tracking-wide"
              style={{ color: "var(--c-ink)" }}
            >
              {bankInfo.iban}
            </p>
          </>
        )}

        <p className="mt-5 text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
          {c.referenceBefore}<strong className="ltr-value">{orderNumber}</strong>{c.referenceAfter}
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href={href(`/siparis/${orderNumber}`)}
          className="c-btn c-btn--solid flex-1"
        >
          {c.viewOrder}
        </Link>
        <Link href={href("/")} className="c-btn c-btn--ghost flex-1">
          {t.cart.continueShopping}
        </Link>
      </div>
    </div>
  );
}