import type { Metadata } from "next";
import Link from "next/link";
import { verifyEmailAction } from "./actions";
import { AuthShell, Notice } from "@/components/auth-shell";
import { ResendForm } from "./resend-form";
import { getI18n } from "@/i18n/server";

// ============================================================
//  E-POSTA DOGRULAMA
//
//  Kullanici e-postadaki baglantiya tikladiginda buraya
//  gelir. Form YOK — token adres satirindan okunur ve
//  sayfa yuklenirken dogrulanir.
//
//  MADDE 12 — Token tek kullanimliktir. Dogrulandiginda
//  usedAt isaretlenir; ayni baglanti ikinci kez calismaz.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.authUi.verifyEmailTitle,
    robots: { index: false, follow: false },
  };
}

export default async function EpostaDogrulaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ token }, { t, href }] = await Promise.all([searchParams, getI18n()]);
  const a = t.authUi;

  // Token yoksa dogrulama denenmez.
  const result = token ? await verifyEmailAction(token) : null;

  // ----------------------------------------------------------
  //  BASARILI
  // ----------------------------------------------------------
  if (result?.status === "success") {
    return (
      <AuthShell
        title={a.verifiedTitle}
        subtitle={a.verifiedSubtitle}
        footer={
          <span style={{ color: "var(--color-smoke)" }}>
            {a.questions}{" "}
            <Link href={href("/iletisim")} className="link-gold">
              {a.writeUs}
            </Link>
          </span>
        }
      >
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full"
            style={{ background: "rgba(201,162,39,0.16)" }}
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--color-gold-light)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>

          <p
            className="mt-5 text-sm leading-relaxed"
            style={{ color: "var(--color-smoke)" }}
          >
            {result.message}
          </p>

          <Link href={href("/giris")} className="btn btn--gold mt-7 w-full">
            {t.header.login}
          </Link>
        </div>
      </AuthShell>
    );
  }

  // ----------------------------------------------------------
  //  BASARISIZ VEYA TOKEN YOK
  //
  //  Hata sebebi AYRINTILI VERILMEZ: "token suresi dolmus"
  //  ile "token gecersiz" ayni mesaji doner. Aksi halde
  //  saldirgan token tahmininde geri bildirim alir.
  // ----------------------------------------------------------
  return (
    <AuthShell
      title={a.verifyFailedTitle}
      subtitle={a.verifyFailedSubtitle}
      footer={
        <Link href={href("/giris")} className="link-muted">
          {a.backToLogin}
        </Link>
      }
    >
      <div className="flex flex-col gap-6">
        {result?.status === "error" && (
          <Notice tone="error">{result.message}</Notice>
        )}

        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--color-smoke)" }}
        >
          {a.verifyLinkInfo}
        </p>

        <ResendForm />
      </div>
    </AuthShell>
  );
}