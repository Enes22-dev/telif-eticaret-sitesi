"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { withdrawConsentAction } from "@/app/[lang]/cerez/actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  RIZAYI GERI AL
//
//  KVKK — Riza HER ZAMAN geri alinabilmeli. Buton
//  yalnizca riza cerezini degil, gecmiste birakilmis
//  izleme cerezlerini de temizler.
// ============================================================

export function WithdrawConsentButton() {
  const router = useRouter();
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function withdraw() {
    startTransition(async () => {
      await withdrawConsentAction();
      setDone(true);
      router.refresh();
    });
  }

  if (done) {
    return (
      <p className="notice notice--success" role="status">
        {t.cookies.withdrawn}
      </p>
    );
  }

  return (
    <button
      type="button"
      onClick={withdraw}
      disabled={pending}
      className="c-btn c-btn--ghost my-4"
      style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
    >
      {pending ? t.cookies.withdrawing : t.cookies.withdraw}
    </button>
  );
}