"use client";

import Link from "next/link";
import { useActionState } from "react";
import { trackOrderAction } from "@/app/[lang]/hesabim/siparislerim/actions";
import { EmailField } from "@/components/email-field";
import { useI18n } from "@/i18n/client";

// ============================================================
//  UYELIKSIZ SIPARIS TAKIBI — MADDE 16.1
//
//  Kimlik dogrulamasi GEREKTIRMEZ. Bu yuzden ne gosterdigi
//  kritik: yalnizca durum, kargo firmasi ve takip numarasi.
//
//  ADRES, TUTAR ve ODEME BILGISI GOSTERILMEZ.
//  Siparis numarasini ele geciren biri (fis fotografi,
//  omuz surfu) yalnizca "kargo nerede" ogrenebilir —
//  musterinin ev adresini veya ne kadar harcadigini degil.
// ============================================================

type TrackResult = {
  orderNumber: string;
  statusLabel: string;
  createdAt: string | Date;
  shippingCarrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | Date | null;
  deliveredAt: string | Date | null;
};

const initial = { status: "idle" as const };

function formatDate(value: string | Date, intl: string): string {
  return new Date(value).toLocaleDateString(intl, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function TrackForm() {
  const { t, href, intl } = useI18n();
  const [state, formAction, pending] = useActionState(
    trackOrderAction,
    initial,
  );

  const order =
    state.status === "success" && "order" in state
      ? (state.order as TrackResult)
      : null;

  return (
    <>
      <form
        action={formAction}
        noValidate
        className="mx-auto flex max-w-104 flex-col gap-5"
      >
        {state.status === "error" && (
          <p className="notice notice--error" role="alert">
            {state.message}
          </p>
        )}

        <div className="field">
          <label className="field__label" htmlFor="orderNumber">
            {t.checkout.orderNumber}
          </label>
          <input
            id="orderNumber"
            name="orderNumber"
            className="field__input"
            placeholder="QX-XXXXX-XXXXX"
            maxLength={40}
            autoComplete="off"
          />
        </div>

        <EmailField
          name="email"
          autoComplete="email"
          hint={t.track.emailHint}
        />

        <button
          type="submit"
          disabled={pending}
          className="c-btn c-btn--solid w-full"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? t.track.searching : t.track.search}
        </button>
      </form>

      {/* ====================================================
          SONUC
          ==================================================== */}
      {order && (
        <div
          className="mx-auto mt-10 max-w-lg rounded-sm border p-6"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <p className="field__label">{t.checkout.orderNumber}</p>
          <p
            className="mt-1 text-lg tracking-[0.12em]"
            style={{ color: "var(--c-accent)" }}
          >
            {order.orderNumber}
          </p>

          <div
            className="my-5 h-px w-full"
            style={{ background: "var(--c-line)" }}
          />

          {/* Zaman cizelgesi */}
          <ol className="flex flex-col gap-4">
            <TimelineStep
              label={t.track.stepReceived}
              date={formatDate(order.createdAt, intl)}
              done
            />

            <TimelineStep
              label={t.track.stepShipped}
              date={order.shippedAt ? formatDate(order.shippedAt, intl) : null}
              done={Boolean(order.shippedAt)}
            />

            <TimelineStep
              label={t.track.stepDelivered}
              date={order.deliveredAt ? formatDate(order.deliveredAt, intl) : null}
              done={Boolean(order.deliveredAt)}
              last
            />
          </ol>

          <div
            className="my-5 h-px w-full"
            style={{ background: "var(--c-line)" }}
          />

          <p className="field__label">{t.track.currentStatus}</p>
          <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
            {order.statusLabel}
          </p>

          {order.trackingNumber && (
            <>
              <p className="field__label mt-5">{t.cart.shipping}</p>
              <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
                {order.shippingCarrier}
              </p>
              <p
                className="mt-1 font-mono text-sm tracking-wide"
                style={{ color: "var(--c-muted)" }}
              >
                {order.trackingNumber}
              </p>
            </>
          )}

          <p
            className="mt-6 text-xs leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {t.track.loginBefore}{" "}
            <Link href={href("/giris")} className="link-gold">
              {t.track.loginLink}
            </Link>
            {t.track.loginAfter}
          </p>
        </div>
      )}
    </>
  );
}

function TimelineStep({
  label,
  date,
  done,
  last,
}: {
  label: string;
  date: string | null;
  done: boolean;
  last?: boolean;
}) {
  return (
    <li className="flex gap-3">
      <div className="flex flex-col items-center">
        <span
          className="flex h-5 w-5 flex-none items-center justify-center rounded-full"
          style={{
            background: done
              ? "var(--c-accent)"
              : "color-mix(in srgb, var(--c-ink) 12%, transparent)",
          }}
          aria-hidden="true"
        >
          {done && (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--c-bg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          )}
        </span>

        {!last && (
          <span
            className="mt-1 w-px flex-1"
            style={{
              background: done
                ? "var(--c-accent)"
                : "color-mix(in srgb, var(--c-ink) 12%, transparent)",
              minHeight: "1.25rem",
            }}
            aria-hidden="true"
          />
        )}
      </div>

      <div className="pb-1">
        <p
          className="text-sm"
          style={{ color: done ? "var(--c-ink)" : "var(--c-muted)" }}
        >
          {label}
        </p>
        {date && (
          <p className="mt-0.5 text-xs" style={{ color: "var(--c-muted)" }}>
            {date}
          </p>
        )}
      </div>
    </li>
  );
}