"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { CountryOption } from "@telif-eticaret/core/geo";
import { useToast } from "@/components/toast";
import {
  deleteShippingRateAction,
  saveShippingRateAction,
  type ShippingRateState,
} from "./actions";

// ============================================================
//  KARGO UCRETLERI — YONETIM ARAYUZU
//
//  Her satir kendi formu: bir ulkeyi kaydetmek digerlerini
//  etkilemez. "INTL" = diger tum ulkeler.
// ============================================================

type Rate = {
  country: string;
  fee: string;
  freeShippingThreshold: string | null;
  updatedAt: string;
};

const initial: ShippingRateState = { status: "idle" };
const INTL = "INTL";

function useResult(state: ShippingRateState, onSuccess?: () => void) {
  const router = useRouter();
  const { toast } = useToast();
  useEffect(() => {
    if (state.status === "success") {
      toast(state.message);
      onSuccess?.();
      router.refresh();
    }
    // onSuccess her render'da yeni; yalnizca sonuc degisince calissin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, toast, router]);
}

function MoneyInput({
  name,
  label,
  defaultValue,
  errors,
  placeholder,
}: {
  name: string;
  label: string;
  defaultValue?: string | null;
  errors?: string[];
  placeholder?: string;
}) {
  return (
    <div className="field">
      <label className="label">
        {label}
        <input
          name={name}
          className="input mt-1"
          inputMode="decimal"
          maxLength={10}
          defaultValue={defaultValue ?? ""}
          placeholder={placeholder}
          aria-invalid={errors?.length ? true : undefined}
        />
      </label>
      {errors?.length ? <span className="error">{errors[0]}</span> : null}
    </div>
  );
}

function RateForm({
  country,
  label,
  rate,
}: {
  country: string;
  label: string;
  rate: Rate | null;
}) {
  const [saveState, saveAction, saving] = useActionState(saveShippingRateAction, initial);
  const [deleteState, deleteAction, deleting] = useActionState(deleteShippingRateAction, initial);
  useResult(saveState);
  useResult(deleteState);

  const fe = saveState.status === "error" ? saveState.fieldErrors : undefined;
  const error =
    saveState.status === "error"
      ? saveState.message
      : deleteState.status === "error"
        ? deleteState.message
        : null;

  return (
    <div className="flex flex-col gap-2 border-b pb-4 last:border-b-0" style={{ borderColor: "var(--color-line)" }}>
      <p className="text-sm" style={{ color: "var(--color-text)" }}>
        {label}
      </p>
      {error && <div className="notice notice--error">{error}</div>}
      <form action={saveAction} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input type="hidden" name="country" value={country} />
        <MoneyInput name="fee" label="Kargo ücreti (₺)" defaultValue={rate?.fee} errors={fe?.fee} />
        <MoneyInput
          name="freeShippingThreshold"
          label="Ücretsiz kargo eşiği (₺)"
          defaultValue={rate?.freeShippingThreshold}
          errors={fe?.freeShippingThreshold}
          placeholder="Boş = eşik yok"
        />
        <button type="submit" className="btn btn--gold btn--sm" disabled={saving}>
          {saving ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </form>
      {rate && (
        <form action={deleteAction}>
          <input type="hidden" name="country" value={country} />
          <button type="submit" className="btn btn--ghost btn--sm" disabled={deleting}>
            {country === INTL ? "Kaldır (Türkiye ücreti uygulansın)" : "Ülkeye özel ücreti kaldır"}
          </button>
        </form>
      )}
    </div>
  );
}

function AddCountryForm({ countries }: { countries: CountryOption[] }) {
  const [state, action, pending] = useActionState(saveShippingRateAction, initial);
  const [formKey, setFormKey] = useState(0);
  useResult(state, () => setFormKey((k) => k + 1));

  const fe = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form key={formKey} action={action} className="flex flex-col gap-3">
      {state.status === "error" && <div className="notice notice--error">{state.message}</div>}
      <div className="field">
        <label className="label">
          Ülke
          <select name="country" className="input mt-1" defaultValue="">
            <option value="" disabled>
              Ülke seçin…
            </option>
            {countries.map((c) => (
              <option key={c.iso2} value={c.iso2}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </label>
        {fe?.country && <span className="error">{fe.country[0]}</span>}
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <MoneyInput name="fee" label="Kargo ücreti (₺)" errors={fe?.fee} />
        <MoneyInput
          name="freeShippingThreshold"
          label="Ücretsiz kargo eşiği (₺)"
          errors={fe?.freeShippingThreshold}
          placeholder="Boş = eşik yok"
        />
        <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
          Ekle
        </button>
      </div>
    </form>
  );
}

export function ShippingRatesManager({
  rates,
  countries,
}: {
  rates: Rate[];
  countries: CountryOption[];
}) {
  const intl = rates.find((r) => r.country === INTL) ?? null;
  const specific = rates.filter((r) => r.country !== INTL);
  const nameOf = (iso2: string) => {
    const c = countries.find((x) => x.iso2 === iso2);
    return c ? `${c.flag} ${c.name}` : iso2;
  };
  const available = countries.filter((c) => !specific.some((r) => r.country === c.iso2));

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Genel yurt dışı kargo ücreti</h2>
        </div>
        <div className="panel-body">
          {!intl && (
            <p className="hint mb-3">
              Henüz girilmedi: ülkeye özel ücreti olmayan yurt dışı siparişlerde şu an
              Türkiye ücreti uygulanıyor.
            </p>
          )}
          <p className="hint mb-3">
            Aşağıda ülkeye özel ücret girmediğiniz tüm yurt dışı siparişlerde bu ücret
            uygulanır.
          </p>
          <RateForm
            key={intl?.updatedAt ?? "yeni"}
            country={INTL}
            label="Genel yurt dışı kargo ücreti"
            rate={intl}
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Ülkeye özel ücretler</h2>
        </div>
        <div className="panel-body flex flex-col gap-4">
          {specific.length === 0 ? (
            <p className="hint">Ülkeye özel ücret yok.</p>
          ) : (
            specific.map((rate) => (
              <RateForm
                key={`${rate.country}-${rate.updatedAt}`}
                country={rate.country}
                label={nameOf(rate.country)}
                rate={rate}
              />
            ))
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Ülke ekle</h2>
        </div>
        <div className="panel-body">
          <AddCountryForm countries={available} />
        </div>
      </section>
    </>
  );
}
