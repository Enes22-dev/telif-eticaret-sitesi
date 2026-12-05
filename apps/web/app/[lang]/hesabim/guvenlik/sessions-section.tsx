"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { revokeSessionAction, revokeAllOtherSessionsAction } from "./actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  AKTIF OTURUMLAR — MADDE 12
//
//  Kullanici kendi oturumlarini gorup kapatabilmeli.
//  Tanimadigi bir cihaz gorurse hemen mudahale edebilir —
//  hesap ele gecirilmelerinin erken tespiti buna bagli.
//
//  IP ve cihaz bilgisi gosteriliyor ama TAM user agent
//  DEGIL: uzun ve okunmaz, ayrica gereksiz parmak izi.
// ============================================================

type SessionRow = {
  id: string;
  deviceLabel: string | null;
  ipAddress: string | null;
  lastActive: Date | string;
  createdAt: Date | string;
  isCurrent: boolean;
};

function formatDate(value: Date | string, intl: string): string {
  return new Date(value).toLocaleString(intl, {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SessionsSection({ sessions }: { sessions: SessionRow[] }) {
  const { t, intl } = useI18n();
  const s = t.security;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmAll, setConfirmAll] = useState(false);

  function revoke(sessionId: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("sessionId", sessionId);
      await revokeSessionAction({ status: "idle" }, fd);
      router.refresh();
    });
  }

  function revokeAll() {
    startTransition(async () => {
      await revokeAllOtherSessionsAction();
      setConfirmAll(false);
      router.refresh();
    });
  }

  const others = sessions.filter((s) => !s.isCurrent);

  return (
    <section className="a-card" aria-labelledby="oturumlar">
      <h2 id="oturumlar" className="c-footer__title">
        {s.activeSessions}
      </h2>

      <p
        className="mt-3 text-sm leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {s.activeSessionsIntro}
      </p>

      <ul className="mt-5 flex flex-col gap-2">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border p-3.5"
            style={{
              borderColor: session.isCurrent
                ? "color-mix(in srgb, var(--c-accent) 45%, transparent)"
                : "var(--c-line)",
            }}
          >
            <div className="min-w-0">
              <p className="text-sm" style={{ color: "var(--c-ink)" }}>
                {session.deviceLabel ?? s.unknownDevice}
                {session.isCurrent && (
                  <span
                    className="ms-2 text-[0.625rem] uppercase tracking-wider"
                    style={{ color: "var(--c-accent)" }}
                  >
                    {s.thisDevice}
                  </span>
                )}
              </p>

              <p className="mt-1 text-xs" style={{ color: "var(--c-muted)" }}>
                {session.ipAddress ?? "—"} · {s.lastActive}{" "}
                {formatDate(session.lastActive, intl)}
              </p>
            </div>

            {!session.isCurrent && (
              <button
                type="button"
                onClick={() => revoke(session.id)}
                disabled={pending}
                className="c-btn c-btn--ghost px-4! py-2! text-[0.6875rem]!"
              >
                {t.common.close}
              </button>
            )}
          </li>
        ))}
      </ul>

      {others.length > 0 && (
        <div className="mt-5">
          {confirmAll ? (
            <div
              className="rounded-[3px] border p-3.5"
              style={{
                borderColor: "rgba(168,57,44,0.4)",
                background: "rgba(168,57,44,0.08)",
              }}
            >
              <p className="text-sm" style={{ color: "#e8a79c" }}>
                {s.willSignOut(others.length)}
              </p>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={revokeAll}
                  disabled={pending}
                  className="c-btn c-btn--solid px-4! py-2! text-[0.6875rem]!"
                >
                  {pending ? s.signingOut : s.yesSignOut}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAll(false)}
                  className="c-btn c-btn--ghost px-4! py-2! text-[0.6875rem]!"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAll(true)}
              className="c-btn c-btn--ghost"
            >
              {s.signOutAllOthers}
            </button>
          )}
        </div>
      )}
    </section>
  );
}