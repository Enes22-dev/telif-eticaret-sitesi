"use client";

import { useRouter } from "next/navigation";
import { useState, useActionState, useTransition } from "react";
import {
  createAddressAction,
  updateAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
  type AccountState,
} from "../actions";
import { PhoneField } from "@/components/phone-field";
import { useI18n } from "@/i18n/client";
import type { CountryOption } from "@/lib/country-codes";

// ============================================================
//  ADRES YONETIMI
//
//  Silme islemi ONAY ISTIYOR. Adres kaydi geri alinamaz
//  (soft delete olsa bile kullanici goremez); tek tikla
//  kaybolmamali.
// ============================================================

type Address = {
  id: string;
  title: string;
  fullName: string;
  phone: string;
  country: string;
  city: string;
  district: string;
  neighborhood: string | null;
  fullAddress: string;
  postalCode: string | null;
  isDefault: boolean;
};

const MAX_ADDRESSES = 20;
const initial: AccountState = { status: "idle" };

export function AddressManager({
  addresses,
  countries,
}: {
  addresses: Address[];
  /** Sunucuda, musterinin dilinde hazirlanan ulke listesi. */
  countries: CountryOption[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const ad = t.address;
  const [editing, setEditing] = useState<Address | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove(id: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", id);
      await deleteAddressAction(initial, fd);
      setConfirmDelete(null);
      router.refresh();
    });
  }

  function makeDefault(id: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", id);
      await setDefaultAddressAction(initial, fd);
      router.refresh();
    });
  }

  if (creating || editing) {
    return (
      <AddressForm
        address={editing}
        countries={countries}
        onDone={() => {
          setCreating(false);
          setEditing(null);
          router.refresh();
        }}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {addresses.length === 0 ? (
        <div className="a-card text-center">
          <p className="text-sm" style={{ color: "var(--c-muted)" }}>
            {ad.none}
          </p>
        </div>
      ) : (
        addresses.map((address) => (
          <article key={address.id} className="a-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm" style={{ color: "var(--c-ink)" }}>
                  {address.title}
                  {address.isDefault && (
                    <span
                      className="ms-2 text-[0.625rem] uppercase tracking-wider"
                      style={{ color: "var(--c-accent)" }}
                    >
                      {t.checkout.default}
                    </span>
                  )}
                </p>

                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: "var(--c-muted)" }}
                >
                  {address.fullName} · {address.phone}
                  <br />
                  {address.fullAddress}
                  <br />
                  {address.neighborhood ? `${address.neighborhood}, ` : ""}
                  {address.district} / {address.city}
                  {address.postalCode ? ` · ${address.postalCode}` : ""}
                  {address.country !== "TR" &&
                    ` · ${countries.find((c) => c.iso2 === address.country)?.name ?? address.country}`}
                </p>
              </div>
            </div>

            {confirmDelete === address.id ? (
              <div
                className="mt-4 rounded-[3px] border p-3"
                style={{
                  borderColor: "rgba(168,57,44,0.4)",
                  background: "rgba(168,57,44,0.08)",
                }}
              >
                <p className="text-sm" style={{ color: "#e8a79c" }}>
                  {ad.confirmDelete}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => remove(address.id)}
                    disabled={pending}
                    className="c-btn c-btn--solid px-4! py-2! text-[0.6875rem]!"
                  >
                    {ad.yesDelete}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(null)}
                    className="c-btn c-btn--ghost px-4! py-2! text-[0.6875rem]!"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(address)}
                  className="c-btn c-btn--ghost px-4! py-2! text-[0.6875rem]!"
                >
                  {ad.edit}
                </button>

                {!address.isDefault && (
                  <button
                    type="button"
                    onClick={() => makeDefault(address.id)}
                    disabled={pending}
                    className="c-btn c-btn--ghost px-4! py-2! text-[0.6875rem]!"
                  >
                    {ad.makeDefault}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmDelete(address.id)}
                  className="link-muted px-2"
                >
                  {ad.delete}
                </button>
              </div>
            )}
          </article>
        ))
      )}

      {addresses.length < MAX_ADDRESSES ? (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="c-btn c-btn--solid"
        >
          {t.checkout.addNewAddress}
        </button>
      ) : (
        <p className="text-xs" style={{ color: "var(--c-muted)" }}>
          {t.accountMsg.maxAddresses(MAX_ADDRESSES)}
        </p>
      )}
    </div>
  );
}

// ============================================================
//  ADRES FORMU
// ============================================================

function AddressForm({
  address,
  countries,
  onDone,
  onCancel,
}: {
  address: Address | null;
  countries: CountryOption[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    address ? updateAddressAction : createAddressAction,
    initial,
  );
  const { t } = useI18n();
  const ad = t.address;
  const [country, setCountry] = useState(address?.country ?? "TR");

  const errors = state.status === "error" ? state.fieldErrors : undefined;

  if (state.status === "success") {
    onDone();
  }

  return (
    <form action={formAction} noValidate className="a-card flex flex-col gap-5">
      {address && <input type="hidden" name="id" value={address.id} />}

      <h2 className="c-footer__title">
        {address ? ad.editTitle : ad.newTitle}
      </h2>

      {state.status === "error" && (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      )}

      <Field
        label={ad.title}
        name="title"
        placeholder={ad.titlePlaceholder}
        maxLength={50}
        defaultValue={address?.title}
        errors={errors?.title}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={t.authUi.fullName}
          name="fullName"
          autoComplete="name"
          maxLength={100}
          defaultValue={address?.fullName}
          errors={errors?.fullName}
        />
        <PhoneField
          name="phone"
          defaultValue={address?.phone}
          errors={errors?.phone}
        />
      </div>

      <div className="field">
        <label className="field__label" htmlFor="country">
          {ad.country}
        </label>
        <select
          id="country"
          name="country"
          className="field__input"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-invalid={errors?.country ? true : undefined}
        >
          {countries.map((c) => (
            <option key={c.iso2} value={c.iso2}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
        {errors?.country && (
          <span className="field__error" role="alert">
            {errors.country[0]}
          </span>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={ad.city}
          name="city"
          maxLength={50}
          defaultValue={address?.city}
          errors={errors?.city}
        />
        <Field
          label={ad.district}
          name="district"
          maxLength={50}
          defaultValue={address?.district}
          errors={errors?.district}
        />
      </div>

      <Field
        label={ad.neighborhood}
        name="neighborhood"
        maxLength={100}
        defaultValue={address?.neighborhood ?? ""}
        errors={errors?.neighborhood}
      />

      <div className="field">
        <label className="field__label" htmlFor="fullAddress">
          {ad.fullAddress}
        </label>
        <textarea
          id="fullAddress"
          name="fullAddress"
          className="field__input"
          rows={3}
          maxLength={500}
          defaultValue={address?.fullAddress}
          aria-invalid={errors?.fullAddress ? true : undefined}
        />
        {errors?.fullAddress && (
          <span className="field__error" role="alert">
            {errors.fullAddress[0]}
          </span>
        )}
      </div>

      <Field
        label={ad.postalCode}
        name="postalCode"
        inputMode={country === "TR" ? "numeric" : "text"}
        maxLength={country === "TR" ? 5 : 12}
        defaultValue={address?.postalCode ?? ""}
        errors={errors?.postalCode}
      />

      <label className="check" htmlFor="isDefault">
        <input
          id="isDefault"
          name="isDefault"
          type="checkbox"
          className="check__box"
          defaultChecked={address?.isDefault}
        />
        <span className="check__text">{ad.setDefault}</span>
      </label>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className="c-btn c-btn--solid"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? t.authUi.saving : ad.save}
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="c-btn c-btn--ghost"
        >
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  errors,
  ...rest
}: {
  label: string;
  name: string;
  errors?: string[];
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="field__input"
        aria-invalid={errors?.length ? true : undefined}
        {...rest}
      />
      {errors?.length ? (
        <span className="field__error" role="alert">
          {errors[0]}
        </span>
      ) : null}
    </div>
  );
}