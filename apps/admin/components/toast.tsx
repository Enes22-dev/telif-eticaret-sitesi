"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// ============================================================
//  BILDIRIM (TOAST) — dokuman 45
//
//  Basarili islemler icin sayfayi kesmeyen kisa geri bildirim.
//
//  NEDEN AYRI BIR SISTEM: server action'lar sonuc dondurur ama
//  liste sayfasi revalidatePath ile yeniden render edilir ve
//  form durumu kaybolur. "Urun silindi" mesajinin ekranda
//  kalabilmesi icin bildirimi sayfa agacinin DISINDA tutan
//  bir katman gerekiyor.
//
//  HATALAR icin toast TEK BASINA yeterli degildir: kaybolur.
//  Form hatalari ayrica alanin altinda .error ile gosterilir.
// ============================================================

export type ToastKind = "ok" | "err";

type Toast = { id: number; kind: ToastKind; message: string };

type ToastApi = {
  /** Kisa bildirim gosterir. Ayni mesaj ust uste yigilmaz. */
  toast: (message: string, kind?: ToastKind) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

/** Bildirim ekranda kalma suresi. Okumaya yetecek kadar, rahatsiz etmeyecek kadar. */
const LIFETIME_MS = 4000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const nextId = useRef(1);

  // Zamanlayicilari saklıyoruz: bilesen sokulurken (unmount)
  // hepsi temizlenmeli, aksi halde React kaldirilmis bir
  // bilesende setState uyarisi verir.
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const t of pending) clearTimeout(t);
      pending.clear();
    };
  }, []);

  const toast = useCallback((message: string, kind: ToastKind = "ok") => {
    const text = message.trim();
    if (!text) return;

    const id = nextId.current++;

    setItems((prev) => {
      // Ayni mesaj zaten duruyorsa tekrar eklemiyoruz.
      // Hizli ard arda tiklamalarda ekran ayni satirla dolmasin.
      if (prev.some((t) => t.message === text && t.kind === kind)) return prev;
      // En fazla 4 bildirim; fazlasi ekrani kaplar.
      return [...prev, { id, kind, message: text }].slice(-4);
    });

    const timer = setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
      timers.current.delete(timer);
    }, LIFETIME_MS);

    timers.current.add(timer);
  }, []);

  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}

      {/*
        role="status" + aria-live="polite":
        ekran okuyucu bildirimi okur ama kullanicinin o anki
        isini BOLMEZ. "assertive" olsaydi her kaydetmede
        odak akisini keserdi.
      */}
      <div className="toast-stack" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`}>
            <span className="toast-mark" aria-hidden="true">
              {t.kind === "ok" ? "✓" : "✕"}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Bildirim gondermek icin kanca.
 *
 * Saglayici disinda cagrilirsa sessizce hicbir sey yapmaz.
 * Bir bildirimin gosterilememesi, ekranin cokmesinden
 * iyidir; islem zaten tamamlanmis oluyor.
 */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  return ctx ?? { toast: () => {} };
}
