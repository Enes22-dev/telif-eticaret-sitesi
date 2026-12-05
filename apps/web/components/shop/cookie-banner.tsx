"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { saveConsentAction } from "@/app/[lang]/cerez/actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  CEREZ ONAY BANNER'I — MADDE 7
//
//  YASAL GEREKLILIK:
//  Zorunlu olmayan hicbir cerez, kullanici ACIKCA onay
//  verene kadar yuklenmez. "Siteyi kullanmaya devam
//  ederek kabul etmis sayilirsiniz" gecerli riza DEGILDIR.
//
//  "Tumunu reddet" butonu "Tumunu kabul et" ile AYNI
//  boyutta ve gorunurlukte. Kullaniciyi kabule iten
//  tasarim (dark pattern) gecerli riza uretmez.
// ============================================================

const CATEGORY_KEYS = ["analytics", "marketing", "preferences"] as const;

export function CookieBanner({ show }: { show: boolean }) {
  const { t, href } = useI18n();
  const [visible, setVisible] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  /*
    Banner ilk boyamada DEGIL, kisa bir gecikmeyle gorunur.

    Sayfa acilir acilmaz ekrani kaplayan bir kutu, icerigi
    gormeden karar vermeye zorlar. Kullanici once nerede
    oldugunu anlasin.
  */
  useEffect(() => {
    if (!show) return;

    const timer = setTimeout(() => setVisible(true), 900);
    return () => clearTimeout(timer);
  }, [show]);

  function submit(action: "accept-all" | "reject-all" | "save", form?: HTMLFormElement) {
    startTransition(async () => {
      const fd = form ? new FormData(form) : new FormData();
      fd.set("action", action);

      await saveConsentAction(fd);
      setVisible(false);
    });
  }

  if (!show || !visible) return null;

  return (
    <div
      className="cookie-banner fixed inset-x-0 bottom-0 z-100 p-3 sm:p-4"
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-title"
    >
      <div
        className="mx-auto max-w-208 rounded-md border p-5 sm:p-6"
        style={{
          borderColor: "rgba(201,162,39,0.32)",
          background: "rgba(20,18,15,0.97)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          boxShadow: "0 24px 56px -20px rgba(0,0,0,0.9)",
        }}
      >
        <h2
          id="cookie-title"
          className="c-footer__title"
          style={{ color: "var(--color-gold-light)" }}
        >
          {t.cookies.title}
        </h2>

        <p
          className="mt-3 text-sm leading-relaxed"
          style={{ color: "var(--color-smoke)" }}
        >
          {t.cookies.introBefore}{" "}
          <strong style={{ color: "var(--color-bone)" }}>
            {t.cookies.introStrong}
          </strong>
          {t.cookies.introAfter}{" "}
          <Link href={href("/cerez-politikasi")} className="link-gold">
            {t.cookies.moreInfo}
          </Link>
        </p>

        {/* ==================================================
            KATEGORI SECIMI
            ================================================== */}
        {settingsOpen && (
          <form
            id="cookie-settings"
            className="mt-5 flex flex-col gap-4 rounded-sm border p-4"
            style={{
              borderColor: "rgba(201,162,39,0.18)",
              background: "rgba(10,9,8,0.5)",
            }}
            onSubmit={(e) => {
              e.preventDefault();
              submit("save", e.currentTarget);
            }}
          >
            {/* Zorunlu cerezler — kapatilamaz, riza gerektirmez */}
            <div className="flex items-start gap-3 opacity-60">
              <input
                type="checkbox"
                className="check__box mt-0.5"
                checked
                disabled
                aria-label={t.cookies.requiredAria}
              />
              <span className="check__text">
                <span style={{ color: "var(--color-bone)" }}>{t.cookies.required}</span>
                <br />
                {t.cookies.requiredDescription}
              </span>
            </div>

            {CATEGORY_KEYS.map((key) => {
              const category = { key, ...t.cookies.categories[key] };
              return (
                <label key={category.key} className="check" htmlFor={category.key}>
                  <input
                    id={category.key}
                    name={category.key}
                    type="checkbox"
                    className="check__box"
                    // VARSAYILAN KAPALI. Onceden isaretli kutu
                    // gecerli riza sayilmaz.
                  />
                  <span className="check__text">
                    <span style={{ color: "var(--color-bone)" }}>
                      {category.label}
                    </span>
                    <br />
                    {category.description}
                  </span>
                </label>
              );
            })}
          </form>
        )}

        {/* ==================================================
            EYLEMLER

            Iki ana buton AYNI boyutta. "Reddet" ikincil
            gorunumde degil — yasal gereklilik.
            ================================================== */}
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => submit("accept-all")}
            disabled={pending}
            className="btn btn--gold flex-1 py-3!"
          >
            {t.cookies.acceptAll}
          </button>

          <button
            type="button"
            onClick={() => submit("reject-all")}
            disabled={pending}
            className="btn btn--outline flex-1 py-3!"
          >
            {t.cookies.rejectAll}
          </button>

          {settingsOpen ? (
            <button
              type="submit"
              form="cookie-settings"
              disabled={pending}
              className="btn btn--outline flex-1 py-3!"
            >
              {t.cookies.save}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="btn btn--outline flex-1 py-3!"
            >
              {t.cookies.settings}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}