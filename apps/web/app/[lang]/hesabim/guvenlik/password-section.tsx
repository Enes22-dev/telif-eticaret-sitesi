"use client";

import { useActionState } from "react";
import { changePasswordAction, type SecurityState } from "./actions";
import { PasswordField } from "@/components/password-field";
import { useI18n } from "@/i18n/client";

// ============================================================
//  SIFRE DEGISTIRME
//
//  Mevcut sifre ZORUNLU — step-up'in yerine geciyor.
//  Oturumu ele geciren biri sifreyi degistirip gercek
//  sahibi disarida birakamasin.
//
//  NOT: changePasswordAction alan bazli hata DONDURMEZ.
//  MADDE 3 geregi "mevcut sifreniz yanlis" ile "yeni sifre
//  kisa" ayirt edilmiyor; tek tip mesaj formun ustunde.
// ============================================================

const initial: SecurityState = { status: "idle" };

export function PasswordSection() {
  const { t } = useI18n();
  const s = t.security;
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    initial,
  );

  return (
    <section className="a-card" aria-labelledby="sifre">
      <h2 id="sifre" className="c-footer__title">
        {s.changePassword}
      </h2>

      <form action={formAction} noValidate className="mt-5 flex flex-col gap-5">
        {state.status === "success" && (
          <p className="notice notice--success" role="status">
            {state.message}
          </p>
        )}

        {state.status === "error" && (
          <p className="notice notice--error" role="alert">
            {state.message}
          </p>
        )}

        <div className="field">
          <label className="field__label" htmlFor="currentPassword">
            {s.currentPassword}
          </label>
          <input
            id="currentPassword"
            name="currentPassword"
            type="password"
            className="field__input"
            autoComplete="current-password"
            maxLength={128}
          />
        </div>

        <PasswordField
          label={t.authUi.newPassword}
          name="newPassword"
          autoComplete="new-password"
        />

        {/*
          MADDE 12 — Sifre degisiminde diger oturumlari
          kapatmak VARSAYILAN. Sifre degistirmenin en yaygin
          sebebi "hesabim ele gecirilmis olabilir"; o durumda
          saldirganin oturumu acik kalmamali.
        */}
        <label className="check" htmlFor="revokeOtherSessions">
          <input
            id="revokeOtherSessions"
            name="revokeOtherSessions"
            type="checkbox"
            className="check__box"
            defaultChecked
          />
          <span className="check__text">
            {s.signOutOthers}
          </span>
        </label>

        <button
          type="submit"
          disabled={pending}
          className="c-btn c-btn--solid self-start"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? s.updating : s.updatePassword}
        </button>
      </form>
    </section>
  );
}