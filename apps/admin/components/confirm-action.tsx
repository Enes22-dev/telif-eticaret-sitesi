"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useToast } from "./toast";

// ============================================================
//  ONAY GEREKTIREN ISLEM — dokuman 30 / 23
//
//  Silme ve arsivleme geri alinmasi zor islemlerdir. Tek
//  tiklamayla calismalari, yanlislikla tiklamayi kalici
//  bir kayba cevirir.
//
//  window.confirm KULLANILMIYOR: tarayici penceresi panelin
//  tasarimindan kopuk, mobilde bicimsiz ve icerigi (urun adi,
//  "3 uründe kullaniliyor" uyarisi) bicimlendirilemiyor.
//
//  <dialog showModal> tercih edildi: odak tuzagi, Esc ile
//  kapanma ve arka plani erisilemez kilma tarayicidan gelir;
//  elle yazilan bir modal bunlarin hepsini kacirir.
// ============================================================

/** Server action'larin ortak donus tipi. */
export type ActionResult = { ok: boolean; message: string };

type Props = {
  /**
   * Onaydan sonra calisacak server action.
   * FormData ile cagrilir; alanlar `fields` icinden gelir.
   */
  action: (formData: FormData) => Promise<ActionResult>;

  /** Action'a gidecek gizli alanlar (id vb.). */
  fields: Record<string, string>;

  /** Modal basligi — "Ürünü sil" gibi. */
  title: string;

  /** Modal metni. Urun adi burada gecmeli ki dogru kaydi sildigini gorsun. */
  message: string;

  /** Tetikleyici butonun metni. */
  triggerLabel: string;

  /** Onay butonunun metni. Varsayilan: "Sil". */
  confirmLabel?: string;

  /** Tetikleyici buton sinifi. */
  triggerClassName?: string;

  /** Islem sirasinda gosterilecek metin. Varsayilan: "Siliniyor…". */
  pendingLabel?: string;

  /** Ek uyari — "Bu görsel 3 üründe kullanılıyor." gibi. */
  warning?: string;

  disabled?: boolean;

  /**
   * Onay penceresi ACILMADAN once calisir.
   *
   * Kullanim: silinecek kaydin baska yerlerde kullanilip
   * kullanilmadigini sorup `warning` metnini hazirlamak.
   * Kullanici karari vermeden ONCE uyariyi gormeli; onay
   * verdikten sonra gostermek gec kalir.
   */
  onBeforeOpen?: () => Promise<void> | void;

  /** Islem BASARIYLA bittikten sonra calisir (liste tazeleme vb.). */
  onDone?: () => void;
};

export function ConfirmAction({
  action,
  fields,
  title,
  message,
  triggerLabel,
  confirmLabel = "Sil",
  triggerClassName = "btn btn--danger btn--sm",
  pendingLabel = "Siliniyor…",
  warning,
  disabled = false,
  onBeforeOpen,
  onDone,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  // <dialog> acilip kapanmasi imperatif bir API. Durumu React
  // tarafinda tutup burada senkronluyoruz; boylece bilesenin
  // geri kalani normal React mantigiyla yazilabiliyor.
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  function confirm() {
    startTransition(async () => {
      try {
        const fd = new FormData();
        for (const [key, value] of Object.entries(fields)) fd.set(key, value);

        const result = await action(fd);
        toast(result.message, result.ok ? "ok" : "err");

        // Basarisizsa pencere ACIK kalir: kullanici hatayi
        // gorup tekrar deneyebilsin ya da vazgecsin.
        if (result.ok) {
          setOpen(false);
          onDone?.();
        }
      } catch {
        // MADDE 21 — ic hata detayi kullaniciya gitmez.
        toast("İşlem tamamlanamadı. Lütfen tekrar deneyin.", "err");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => {
          // Hazirlik adimi (varsa) pencereyi BEKLETMEZ: pencere
          // hemen acilir, uyari metni gelince icinde belirir.
          // Beklemek, tiklama ile pencere arasinda aciklanamayan
          // bir gecikme birakirdi.
          setOpen(true);
          void onBeforeOpen?.();
        }}
        disabled={disabled || pending}
      >
        {triggerLabel}
      </button>

      <dialog
        ref={dialogRef}
        className="modal"
        // Esc ile kapatma tarayicidan gelir; React durumunu
        // da guncellemek icin cancel/close olayini dinliyoruz.
        onClose={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        aria-labelledby={`${title}-baslik`}
      >
        <div className="modal-body">
          <h2 className="modal-title" id={`${title}-baslik`}>
            {title}
          </h2>
          <p className="modal-text">{message}</p>

          {warning && (
            <p className="notice notice--warn" style={{ marginTop: "0.75rem" }}>
              {warning}
            </p>
          )}
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setOpen(false)}
            disabled={pending}
          >
            Vazgeç
          </button>

          {/*
            disabled={pending} — dokuman 43: ayni butona
            tekrar tekrar basilmasi engellenir. Aksi halde
            iki silme istegi ust uste gider.
          */}
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={confirm}
            disabled={pending}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
