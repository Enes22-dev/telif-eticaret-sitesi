"use client";

import { useState, useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  startAdminTotpSetup,
  confirmAdminTotpSetup,
  type SetupState,
} from "./actions";

// ============================================================
//  YONETICI 2FA KURULUMU
//
//  MADDE 3 — Yonetici hesaplarinda 2FA ZORUNLU.
//  Kurulum tamamlanana kadar hicbir yonetim sayfasina
//  erisilemez; guardAdminPage buraya yonlendirir.
//
//  Kurulum IKI ADIM: once secret uretilir ve QR gosterilir,
//  sonra kullanici kodu girip DOGRULAR. Tek adimda acilsaydi
//  ve uygulama yanlis kurulmus olsaydi yonetici hesabina
//  bir daha giremezdi.
// ============================================================

const initial: SetupState = { status: "idle" };

type Setup = {
  secret: string;
  qrDataUrl: string | null;
};

export function AdminTotpSetupForm() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function begin() {
    setError(null);

    startTransition(async () => {
      const result = await startAdminTotpSetup();

      if (result.ok) {
        setSetup({ secret: result.secret, qrDataUrl: result.qrDataUrl });
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card" style={{ maxWidth: "26rem" }}>
        <div className="text-center">
          <span className="wordmark text-base">TELIF_ETICARET</span>
          <p
            className="mt-1.5 text-[0.625rem] uppercase tracking-[0.18em]"
            style={{ color: "var(--color-faint)" }}
          >
            Güvenlik Kurulumu
          </p>
        </div>

        {!setup ? (
          <>
            <div className="notice notice--warn mt-6" role="status">
              Yönetim paneline erişmek için iki adımlı doğrulama kurmanız
              gerekiyor. Bu adım atlanamaz.
            </div>

            <p
              className="mt-5 text-xs leading-relaxed"
              style={{ color: "var(--color-dim)" }}
            >
              Google Authenticator, Microsoft Authenticator veya benzeri bir
              doğrulama uygulamasına ihtiyacınız var. Kurulum sırasında size
              yedek kodlar verilecek — bunları güvenli bir yere kaydedin.
            </p>

            {error && (
              <p className="notice notice--error mt-5" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={begin}
              disabled={pending}
              className="btn btn--gold mt-6 w-full py-2.5!"
            >
              {pending ? "Hazırlanıyor" : "Kuruluma başla"}
            </button>
          </>
        ) : (
          <SetupFlow secret={setup.secret} qrDataUrl={setup.qrDataUrl} />
        )}
      </div>
    </div>
  );
}

// ============================================================
//  KURULUM AKISI
// ============================================================

function SetupFlow({
  secret,
  qrDataUrl,
}: {
  secret: string;
  qrDataUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    confirmAdminTotpSetup,
    initial,
  );

  // Yedek kodlar gosterildi.
  
  if (state.status === "success" && state.backupCodes) {
    return <BackupCodes codes={state.backupCodes} />;
  }

  return (
    <div className="mt-6 flex flex-col gap-5">
      <ol
        className="flex flex-col gap-1.5 text-xs leading-relaxed"
        style={{ color: "var(--color-dim)" }}
      >
        <li>1. Doğrulama uygulamanızı açın.</li>
        <li>2. Aşağıdaki kodu okutun veya anahtarı elle girin.</li>
        <li>3. Uygulamadaki 6 haneli kodu yazın.</li>
      </ol>

      {/*
        QR SUNUCUDA uretildi ve data URI olarak geldi.
        Harici bir QR servisine gonderilseydi TOTP secret'i
        o servise gitmis olurdu (MADDE 11).
      */}
      {qrDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qrDataUrl}
          alt="Doğrulama uygulaması için QR kod"
          width={180}
          height={180}
          className="mx-auto rounded"
        />
      ) : (
        <p className="notice notice--warn text-xs!">
          QR kod gösterilemedi. Aşağıdaki anahtarı elle girin.
        </p>
      )}

      <div>
        <p className="label">Kurulum anahtarı</p>
        <p
          className="mt-1 break-all font-mono text-[0.6875rem]"
          style={{ color: "var(--color-text)" }}
        >
          {secret}
        </p>
      </div>

      <form action={formAction} noValidate className="flex flex-col gap-4">
        {state.status === "error" && (
          <p className="notice notice--error" role="alert">
            {state.message}
          </p>
        )}

        <div className="field">
          <label className="label" htmlFor="code">
            Doğrulama kodu
          </label>
          <input
            id="code"
            name="code"
            className="code-input"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="000000"
            autoFocus
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className="btn btn--gold w-full py-2.5!"
        >
          {pending ? "Doğrulanıyor" : "Etkinleştir"}
        </button>
      </form>
    </div>
  );
}

// ============================================================
//  YEDEK KODLAR — bir kez gosterilir
// ============================================================

function BackupCodes({ codes }: { codes: string[] }) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano erisimi reddedilebilir; kodlar zaten ekranda.
    }
  }

  function download() {
    const blob = new Blob(
      [
        "TELIF_ETICARET YONETIM — Yedek Kodlar\n",
        "Bu kodlari guvenli bir yerde saklayin.\n",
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
    <div className="mt-6">
      <div className="notice notice--warn" role="status">
        İki adımlı doğrulama etkinleştirildi.
      </div>

      <p
        className="mt-5 text-xs leading-relaxed"
        style={{ color: "var(--color-dim)" }}
      >
        Bu kodlar <strong style={{ color: "var(--color-text)" }}>
        yalnızca bir kez</strong> gösterilir. Telefonunuza erişemediğinizde
        yönetim paneline girmenin tek yolu bunlar.
      </p>

      <ul
        className="mt-4 grid grid-cols-2 gap-1.5 rounded p-3 font-mono text-xs"
        style={{
          background: "var(--color-ink)",
          border: "1px solid var(--color-line)",
          color: "var(--color-text)",
        }}
      >
        {codes.map((code) => (
          <li key={code} className="tracking-wider">
            {code}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex gap-2">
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

      <label className="check mt-5" htmlFor="saved">
        <input
          id="saved"
          type="checkbox"
          className="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        <span>Yedek kodlarımı güvenli bir yere kaydettim.</span>
      </label>

      {/*
        Panele gecis TAM SAYFA yenilemesiyle yapiliyor.
        Oturum sunucu tarafinda degisti; router.push
        eski durumu tasiyabilir.
      */}
      <button
        type="button"
        onClick={() => {
          // Oturum sunucuda degisti; router.refresh() sunucu
          // bilesenlerini yeniden calistirir, push() ise
          // guncel oturumla panele gecirir.
          router.refresh();
          router.push("/");
        }}
        disabled={!confirmed}
        className="btn btn--gold mt-5 w-full py-2.5!"
      >
        Yönetim paneline geç
      </button>
    </div>
  );
}