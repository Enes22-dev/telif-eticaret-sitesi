"use client";

import { useActionState, useState } from "react";
import { useI18n } from "@/i18n/client";
import {
  AuthShell,
  Field,
  Notice,
} from "@/components/auth-shell";
import {
  verifyTwoFactorLoginAction,
  cancelTwoFactorAction,
  type TwoFactorState,
} from "./actions";

const initial: TwoFactorState = { status: "idle" };

export default function IkiAdimliForm() {
  const [state, formAction, pending] = useActionState(
    verifyTwoFactorLoginAction,
    initial,
  );

  // Yedek kod yolu ayri gosteriliyor: iki alan ayni anda
  // acik olursa kullanici hangisini doldurdugunu sasirir.
  const [useBackup, setUseBackup] = useState(false);
  const { t } = useI18n();
  const a = t.authUi;

  return (
    <AuthShell
      title={a.twoFactorTitle}
      subtitle={
        useBackup
          ? a.twoFactorBackupSubtitle
          : a.twoFactorSubtitle
      }
      footer={
        <form action={cancelTwoFactorAction}>
          <button type="submit" className="link-muted">
            {a.cancelAndLogout}
          </button>
        </form>
      }
    >
      <form action={formAction} className="flex flex-col gap-5">
        {state.status === "error" && (
          <Notice tone="error">{state.message}</Notice>
        )}

        {useBackup ? (
          <Field
            label={a.backupCode}
            name="backupCode"
            placeholder="ABCDE-FGHJK"
            autoComplete="one-time-code"
            maxLength={20}
            autoFocus
            required
          />
        ) : (
          <div className="field">
            <label className="field__label" htmlFor="code">
              {a.verificationCode}
            </label>
            <input
              id="code"
              name="code"
              type="text"
              className="code-input"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="000000"
              autoFocus
              required
            />
          </div>
        )}

        <button
          type="submit"
          className="btn btn--gold w-full"
          disabled={pending}
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? a.verifying : a.verify}
        </button>
      </form>

      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={() => setUseBackup((v) => !v)}
          className="link-muted"
        >
          {useBackup
            ? a.useAuthenticator
            : a.useBackupCode}
        </button>
      </div>
    </AuthShell>
  );
}