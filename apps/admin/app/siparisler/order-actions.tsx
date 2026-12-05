"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  changeOrderStatusAction,
  markShippedAction,
  confirmBankTransferAction,
  approveRefundAction,
  rejectRequestAction,
  type OrderAdminState,
} from "./actions";

// ============================================================
//  SIPARIS DETAY — ISLEM FORMLARI (Madde 30)
//
//  GUvenlik (Madde 12.2 — Step-up auth):
//   - approveRefundAction SUPER_ADMIN + sifre gerektirir.
//     Action needsStepUp donerse sifre alani acilir.
//   - Digor action'lar requireAdmin (guard zaten yapmis).
//   - Tum alanlar server tarafinda Zod ile dogrulanir;
//     client price/status degistiremez (Madde 1.4).
// ============================================================

type Detail = {
  id: string;
  status: string;
  paymentMethod: string;
  allowedTransitions: { value: string; label: string }[];
};

export function OrderActions({ order }: { order: Detail }) {
  const router = useRouter();

  const [statusState, statusAction, statusPending] = useActionState<
    OrderAdminState,
    FormData
  >(changeOrderStatusAction, { status: "idle" });

  const [shipState, shipAction, shipPending] = useActionState<
    OrderAdminState,
    FormData
  >(markShippedAction, { status: "idle" });

  const [bankState, bankAction, bankPending] = useActionState<
    OrderAdminState,
    FormData
  >(confirmBankTransferAction, { status: "idle" });

  const [refundState, refundAction, refundPending] = useActionState<
    OrderAdminState,
    FormData
  >(approveRefundAction, { status: "idle" });

  const [rejectState, rejectAction, rejectPending] = useActionState<
    OrderAdminState,
    FormData
  >(rejectRequestAction, { status: "idle" });

  // Iade icin step-up sifre alani
  const [showPw, setShowPw] = useState(false);

  function refreshOnSuccess(state: OrderAdminState) {
    if (state.status === "success") router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {/* DURUM DEGISTIRME */}
      {order.allowedTransitions.length > 0 && (
        <form
          action={statusAction}
          className="panel"
          onSubmit={() => setTimeout(() => refreshOnSuccess(statusState), 0)}
        >
          <div className="panel-head">
            <h2 className="panel-title">Durum değiştir</h2>
          </div>
          <div className="panel-body flex flex-wrap items-end gap-3">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="field" style={{ minWidth: "12rem" }}>
              <label className="label" htmlFor="st">
                Yeni durum
              </label>
              <select id="st" name="status" className="select" required>
                <option value="">Seçin…</option>
                {order.allowedTransitions.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ flex: "1 1 12rem" }}>
              <label className="label" htmlFor="st-note">
                Not
              </label>
              <input id="st-note" name="note" className="input" maxLength={500} />
            </div>
            <button type="submit" className="btn btn--gold btn--sm" disabled={statusPending}>
              {statusPending ? "…" : "Uygula"}
            </button>
          </div>
          {statusState.status === "error" && (
            <div className="panel-body pt-0">
              <div className="notice notice--error">{statusState.message}</div>
            </div>
          )}
        </form>
      )}

      {/* KARGOYA VER */}
      {order.status === "PREPARING" && (
        <form
          action={shipAction}
          className="panel"
          onSubmit={() => setTimeout(() => refreshOnSuccess(shipState), 0)}
        >
          <div className="panel-head">
            <h2 className="panel-title">Kargoya ver</h2>
          </div>
          <div className="panel-body grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="field">
              <label className="label" htmlFor="carrier">
                Kargo firması
              </label>
              <input id="carrier" name="carrier" className="input" required maxLength={80} />
            </div>
            <div className="field">
              <label className="label" htmlFor="tracking">
                Takip no
              </label>
              <input id="tracking" name="trackingNumber" className="input" required maxLength={80} />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn--gold btn--sm" disabled={shipPending}>
                {shipPending ? "…" : "Kargoya ver"}
              </button>
            </div>
          </div>
          {shipState.status === "error" && (
            <div className="panel-body pt-0">
              <div className="notice notice--error">{shipState.message}</div>
            </div>
          )}
        </form>
      )}

      {/* HAVALE ONAYLA */}
      {order.paymentMethod === "BANK_TRANSFER" && order.status === "PENDING_PAYMENT" && (
        <form
          action={bankAction}
          className="panel"
          onSubmit={() => setTimeout(() => refreshOnSuccess(bankState), 0)}
        >
          <div className="panel-head">
            <h2 className="panel-title">Havale onayla</h2>
          </div>
          <div className="panel-body flex flex-wrap items-end gap-3">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="field" style={{ flex: "1 1 14rem" }}>
              <label className="label" htmlFor="bank-note">
                Not
              </label>
              <input id="bank-note" name="note" className="input" maxLength={500} />
            </div>
            <button type="submit" className="btn btn--gold btn--sm" disabled={bankPending}>
              {bankPending ? "…" : "Banka mutabakatı yapıldı"}
            </button>
          </div>
          {bankState.status === "error" && (
            <div className="panel-body pt-0">
              <div className="notice notice--error">{bankState.message}</div>
            </div>
          )}
        </form>
      )}

      {/* IADE (step-up) */}
      {order.status === "REFUND_REQUESTED" && (
        <form
          action={refundAction}
          className="panel"
          onSubmit={() => {
            if (refundState.status === "error" && refundState.needsStepUp) {
              setShowPw(true);
            }
            setTimeout(() => refreshOnSuccess(refundState), 0);
          }}
        >
          <div className="panel-head">
            <h2 className="panel-title">İade onayla</h2>
          </div>
          <div className="panel-body grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="field">
              <label className="label" htmlFor="ref-amount">
                Tutar (₺)
              </label>
              <input
                id="ref-amount"
                name="amount"
                className="input mono"
                required
                inputMode="decimal"
                placeholder="0.00"
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="ref-reason">
                Neden
              </label>
              <input id="ref-reason" name="reason" className="input" required maxLength={300} />
            </div>
            {(showPw || (refundState.status === "error" && refundState.needsStepUp)) && (
              <div className="field sm:col-span-2">
                <label className="label" htmlFor="ref-pw">
                  Yönetici şifreniz (step-up)
                </label>
                <input
                  id="ref-pw"
                  name="password"
                  type="password"
                  className="input"
                  autoComplete="current-password"
                  required
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn--gold btn--sm" disabled={refundPending}>
                {refundPending ? "…" : "İadeyi onayla"}
              </button>
              {refundState.status === "error" && (
                <span className="notice notice--error" style={{ marginLeft: "0.75rem" }}>
                  {refundState.message}
                </span>
              )}
              {refundState.status === "success" && (
                <span className="notice notice--success" style={{ marginLeft: "0.75rem" }}>
                  {refundState.message}
                </span>
              )}
            </div>
          </div>
        </form>
      )}

      {/* TALEBI REDDET */}
      {(order.status === "CANCEL_REQUESTED" || order.status === "REFUND_REQUESTED") && (
        <form
          action={rejectAction}
          className="panel"
          onSubmit={() => setTimeout(() => refreshOnSuccess(rejectState), 0)}
        >
          <div className="panel-head">
            <h2 className="panel-title">Talebi reddet</h2>
          </div>
          <div className="panel-body flex flex-wrap items-end gap-3">
            <input type="hidden" name="orderId" value={order.id} />
            <div className="field" style={{ flex: "1 1 14rem" }}>
              <label className="label" htmlFor="rej-note">
                Neden (müşteriye bildirilir)
              </label>
              <input id="rej-note" name="note" className="input" maxLength={500} />
            </div>
            <button type="submit" className="btn btn--danger btn--sm" disabled={rejectPending}>
              {rejectPending ? "…" : "Reddet"}
            </button>
          </div>
          {rejectState.status === "error" && (
            <div className="panel-body pt-0">
              <div className="notice notice--error">{rejectState.message}</div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
