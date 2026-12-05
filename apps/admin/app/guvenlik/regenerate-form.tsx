"use client";

import { useState, useActionState } from "react";
import { regenerateAdminBackupCodes, type SetupState } from "./iki-adimli-kurulum/actions";

// ============================================================
//  YEDEK KODLARI YENILE — sifre (step-up) sorar
//
//  Basarida yeni 10 kod BIR KEZ gosterilir; DB'de yalnizca
//  hash'leri durur. Eski kodlar aninda gecersizlesir.
// ============================================================

const initial: SetupState = { status: "idle" };

export function RegenerateBackupCodes({ remaining }: { remaining: number }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    regenerateAdminBackupCodes,
    initial,
  );

  if (state.status === "success") {
    return <ShowCodes codes={state.backupCodes} />;
  }

  return (
    <article className="panel">
      <div className="panel-body flex flex-col gap-4">
        <p className="text-sm" style={{ color: "var(--color-text)" }}>
          {remaining} yedek kod kaldı
        </p>

        {remaining <= 2 && (
          <div className="notice notice--warn">
            Kodlarınız azalıyor. Tükenirse ve doğrulama uygulamanıza
            erişemezseniz yönetim paneline giremezsiniz.
          </div>
        )}

        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="btn btn--ghost btn--sm self-start"
          >
            Yedek kodları yenile
          </button>
        ) : (
          <form action={formAction} className="flex flex-col gap-3">
            <p
              className="text-[0.6875rem]"
              style={{ color: "var(--color-dim)" }}
            >
              Yeni 10 kod üretilir. <strong>Eski kodlar geçersiz olur.</strong>
            </p>

            {state.status === "error" && (
              <div className="notice notice--error">{state.message}</div>
            )}

            <div className="field">
              <label className="label" htmlFor="regen-pw">
                Şifreniz
              </label>
              <input
                id="regen-pw"
                name="password"
                type="password"
                className="input"
                autoComplete="current-password"
                maxLength={128}
                autoFocus
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={pending}
                className="btn btn--gold btn--sm"
              >
                {pending ? "Üretiliyor…" : "Yeni kodlar üret"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn btn--ghost btn--sm"
              >
                Vazgeç
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}

function ShowCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // pano reddedilebilir — kodlar zaten ekranda
    }
  }

  function download() {
    const blob = new Blob(
      [
        "TELIF_ETICARET YONETIM — Yedek Kodlar\n",
        "Her kod YALNIZCA BIR KEZ kullanilabilir.\n\n",
        codes.join("\n"),
      ],
      { type: "text/plain" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "telif-eticaret-yonetim-yedek-kodlar.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <article className="panel">
      <div className="panel-body flex flex-col gap-4">
        <div className="notice notice--warn">
          Yeni yedek kodlarınız hazır. Bu ekran bir daha gösterilmez.
        </div>

        <ul
          className="grid grid-cols-2 gap-1.5 rounded p-3 font-mono text-xs"
          style={{
            background: "var(--color-ink)",
            border: "1px solid var(--color-line)",
            color: "var(--color-text)",
          }}
        >
          {codes.map((c) => (
            <li key={c} className="tracking-wider">
              {c}
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={copyAll}
            className="btn btn--ghost btn--sm flex-1"
          >
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
          <button
            type="button"
            onClick={download}
            className="btn btn--ghost btn--sm flex-1"
          >
            İndir
          </button>
        </div>
      </div>
    </article>
  );
}
