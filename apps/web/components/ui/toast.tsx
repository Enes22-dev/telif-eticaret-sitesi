    "use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

// ============================================================
//  BILDIRIM BALONU (TOAST)
//
//  Kisa geri bildirimler icin: "Sepete eklendi",
//  "Adres kaydedildi" gibi.
//
//  HATA BILDIRIMLERI ICIN KULLANILMAZ.
//  Toast kaybolur; hata mesaji kalmali ve kullanicinin
//  duzeltmesi gereken alanin YANINDA gorunmeli.
//  Bir formu doldururken kacirdiginiz hatayi bir daha
//  goremezseniz ne yapacaginizi bilemezsiniz.
// ============================================================

type Toast = {
  id: number;
  message: string;
  tone: "success" | "info";
};

type ToastContextValue = {
  show: (message: string, tone?: Toast["tone"]) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const DURATION_MS = 3500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback(
    (message: string, tone: Toast["tone"] = "success") => {
      const id = Date.now() + Math.random();

      setToasts((current) => [...current, { id, message, tone }]);

      setTimeout(() => {
        setToasts((current) => current.filter((t) => t.id !== id));
      }, DURATION_MS);
    },
    [],
  );

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/*
        aria-live="polite": ekran okuyucu mevcut okumayi
        kesmeden bildirimi iletir. "assertive" olsaydi
        kullanicinin okudugu seyi keserdi.
      */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-100 flex flex-col items-center gap-2 p-4"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="toast pointer-events-auto flex max-w-104 items-center gap-3 rounded-[3px] border px-4 py-3 text-sm shadow-lg"
            style={{
              borderColor:
                toast.tone === "success"
                  ? "color-mix(in srgb, var(--c-accent) 50%, transparent)"
                  : "var(--c-line)",
              background: "var(--c-surface)",
              color: "var(--c-ink)",
            }}
          >
            {toast.tone === "success" && (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--c-accent)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="flex-none"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            )}

            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Bildirim gostermek icin.
 *
 * Saglayici disinda cagrilirsa sessizce hicbir sey yapmaz —
 * bir bildirim gosterilememesi sayfayi cokertmemeli.
 */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);

  if (!context) {
    return { show: () => undefined };
  }

  return context;
}