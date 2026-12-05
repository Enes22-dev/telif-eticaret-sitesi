"use client";

import { useState, useActionState } from "react";
import {
  cancelOrderAction,
  refundOrderAction,
  type OrderActionState,
} from "../actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  IPTAL / IADE TALEBI
//
//  Kargoya verilmis siparis IPTAL edilemez, yalnizca IADE.
//  Bu ayrimi sunucudaki durum makinesi zorluyor; burada
//  yalnizca dogru formu gosteriyoruz.
//
//  Form baslangicta KAPALI: yanlislikla iptal talebi
//  olusturulmasin diye bir adim daha var.
// ============================================================

const initial: OrderActionState = { status: "idle" };

export function OrderRequestForm({
  orderId,
  kind,
}: {
  orderId: string;
  kind: "cancel" | "refund";
}) {
  const [open, setOpen] = useState(false);

  const [state, formAction, pending] = useActionState(
    kind === "cancel" ? cancelOrderAction : refundOrderAction,
    initial,
  );

  const { t } = useI18n();
  const r = t.orderRequest;
  const title = kind === "cancel" ? r.cancelTitle : r.refundTitle;
  const buttonLabel =
    kind === "cancel" ? r.cancelCreate : r.refundCreate;

  if (state.status === "success") {
    return (
      <div className="a-card">
        <p className="notice notice--success">{state.message}</p>
      </div>
    );
  }

  return (
    <section className="a-card" aria-labelledby="talep">
      <h2 id="talep" className="c-footer__title">
        {title}
      </h2>

      {!open ? (
        <>
          <p
            className="mt-3 text-sm leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {kind === "cancel"
              ? r.cancelIntro
              : r.refundIntro}
          </p>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="c-btn c-btn--ghost mt-5"
          >
            {buttonLabel}
          </button>
        </>
      ) : (
        <form action={formAction} noValidate className="mt-4 flex flex-col gap-4">
          <input type="hidden" name="orderId" value={orderId} />

          {state.status === "error" && (
            <p className="notice notice--error" role="alert">
              {state.message}
            </p>
          )}

          <div className="field">
            <label className="field__label" htmlFor="reason">
              {r.reason}
            </label>
            <textarea
              id="reason"
              name="reason"
              className="field__input"
              rows={3}
              minLength={5}
              maxLength={500}
              placeholder={
                kind === "cancel"
                  ? r.cancelPlaceholder
                  : r.refundPlaceholder
              }
              autoFocus
            />
            <span className="field__hint">{r.minChars}</span>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className="c-btn c-btn--solid"
              style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
            >
              {pending ? t.authUi.sending : r.submit}
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="c-btn c-btn--ghost"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}