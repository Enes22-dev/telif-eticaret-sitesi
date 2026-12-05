"use client";

import { useActionState, useState } from "react";
import {
  createCouponAction,
  updateCouponAction,
  archiveCouponAction,
  type CouponAdminState,
} from "./actions";

// ============================================================
//  KUPON FORMU (Madde 35)
//
//  MADDE 6.2 — Yuzde indirimde ust sinir (maxDiscount)
//  ZORUNLU. Backend .refine ile zorlar; arayuzde de
//  discountType=PERCENTAGE iken maxDiscount alanini
//  zorunlu isaretliyoruz (kirmizi yildiz).
//
//  GUvenlik: requireAdmin + couponSchema; code uppercase
//  + regex (A-Z0-9-); mass assignment yok.
// ============================================================

type Coupon = {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: string;
  minOrderAmount: string | null;
  maxDiscount: string | null;
  usageLimit?: number | null;
  perUserLimit: number;
  startsAt: Date | null;
  expiresAt: Date | null;
  isActive: boolean;
};

export function CouponForm({ initial }: { initial?: Coupon }) {
  const isEdit = Boolean(initial?.id);
  const action = isEdit ? updateCouponAction : createCouponAction;
  const [state, formAction, pending] = useActionState<CouponAdminState, FormData>(
    action,
    { status: "idle" },
  );

  const [type, setType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">(
    initial?.discountType ?? "PERCENTAGE",
  );

  const v: Coupon = initial ?? {
    id: "",
    code: "",
    discountType: "PERCENTAGE",
    discountValue: "",
    minOrderAmount: null,
    maxDiscount: null,
    usageLimit: null,
    perUserLimit: 1,
    startsAt: null,
    expiresAt: null,
    isActive: true,
  };

  const fe = state.status === "error" ? state.fieldErrors : undefined;
  const isPercent = type === "PERCENTAGE";

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{isEdit ? "Kupon düzenle" : "Yeni kupon"}</h2>
      </div>
      <div className="panel-body grid gap-3 sm:grid-cols-2">
        {isEdit && <input type="hidden" name="id" value={initial!.id} />}
        {state.status === "error" && (
          <div className="notice notice--error sm:col-span-2">{state.message}</div>
        )}
        {state.status === "success" && (
          <div className="notice notice--success sm:col-span-2">{state.message}</div>
        )}

        <div className="field">
          <label className="label" htmlFor="cp-code">
            Kod *
          </label>
          <input
            id="cp-code"
            name="code"
            className="input mono"
            defaultValue={v.code}
            required
            maxLength={50}
            style={{ textTransform: "uppercase" }}
            placeholder="YAZKAMPANYA"
          />
          {fe?.code && <span className="error">{fe.code[0]}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-type">
            Tip *
          </label>
          <select
            id="cp-type"
            name="discountType"
            className="select"
            defaultValue={v.discountType}
            onChange={(e) => setType(e.target.value as "PERCENTAGE" | "FIXED_AMOUNT")}
          >
            <option value="PERCENTAGE">Yüzde (%)</option>
            <option value="FIXED_AMOUNT">Sabit tutar (₺)</option>
          </select>
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-value">
            Değer * {isPercent ? "(%)" : "(₺)"}
          </label>
          <input
            id="cp-value"
            name="discountValue"
            className="input mono"
            defaultValue={v.discountValue}
            required
            inputMode="decimal"
            placeholder={isPercent ? "10" : "50.00"}
          />
          {fe?.discountValue && <span className="error">{fe.discountValue[0]}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-min">
            Min. sipariş tutarı
          </label>
          <input
            id="cp-min"
            name="minOrderAmount"
            className="input mono"
            defaultValue={v.minOrderAmount ?? ""}
            inputMode="decimal"
            placeholder="opsiyonel"
          />
        </div>

        <div className="field sm:col-span-2">
          <label className="label" htmlFor="cp-max">
            Maksimum indirim {isPercent ? "(₺) *" : "(₺)"}
            {isPercent && <span style={{ color: "var(--color-gold)" }}> — zorunlu</span>}
          </label>
          <input
            id="cp-max"
            name="maxDiscount"
            className="input mono"
            defaultValue={v.maxDiscount ?? ""}
            required={isPercent}
            inputMode="decimal"
            placeholder={isPercent ? "örn. 200.00" : "opsiyonel"}
          />
          {fe?.maxDiscount && <span className="error">{fe.maxDiscount[0]}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-usage">
            Kullanım limiti
          </label>
          <input
            id="cp-usage"
            name="usageLimit"
            type="number"
            className="input mono"
            defaultValue={v.usageLimit ?? ""}
            min={1}
            max={1000000}
            placeholder="sınırsız"
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-peruser">
            Kişi başı limit
          </label>
          <input
            id="cp-peruser"
            name="perUserLimit"
            type="number"
            className="input mono"
            defaultValue={v.perUserLimit}
            min={1}
            max={100}
            required
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-start">
            Başlangıç
          </label>
          <input
            id="cp-start"
            name="startsAt"
            type="datetime-local"
            className="input"
            defaultValue={v.startsAt ? toLocal(v.startsAt) : ""}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="cp-end">
            Bitiş
          </label>
          <input
            id="cp-end"
            name="expiresAt"
            type="datetime-local"
            className="input"
            defaultValue={v.expiresAt ? toLocal(v.expiresAt) : ""}
          />
        </div>

        <label className="check">
          <input type="checkbox" name="isActive" className="checkbox" defaultChecked={v.isActive} />
          Aktif
        </label>

        <div className="flex items-center gap-2 sm:col-span-2">
          <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
            {pending ? "…" : isEdit ? "Kaydet" : "Oluştur"}
          </button>
          {isEdit && <ArchiveButton id={initial!.id} code={v.code} />}
        </div>
      </div>
    </form>
  );
}

function ArchiveButton({ id, code }: { id: string; code: string }) {
  const [state, formAction, pending] = useActionState<CouponAdminState, FormData>(
    archiveCouponAction,
    { status: "idle" },
  );
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="btn btn--danger btn--sm"
        disabled={pending}
        onClick={(e) => {
          if (!confirm(`"${code}" kuponunu arşivlemek istediğinize emin misiniz?`)) {
            e.preventDefault();
          }
        }}
      >
        {pending ? "…" : "Arşivle"}
      </button>
    </form>
  );
}

function toLocal(d: Date): string {
  const dt = new Date(d);
  const off = dt.getTimezoneOffset() * 60000;
  return new Date(dt.getTime() - off).toISOString().slice(0, 16);
}
