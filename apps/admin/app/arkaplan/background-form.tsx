"use client";

import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  saveBackgroundAction,
  resetBackgroundAction,
  type BackgroundState,
} from "./actions";
import { ImageUrlField } from "@/components/image-url-field";
import { useToast } from "@/components/toast";

// ============================================================
//  ARKA PLAN FORMU
//
//  Ustte SU ANKI arka plan buyuk onizlemeyle gosterilir —
//  yonetici neyi degistirdigini gormeden degistirmemeli.
//  Altta yeni adres alani.
// ============================================================

const EMPTY: BackgroundState = { status: "idle" };

export function BackgroundForm({
  current,
  isDefault,
}: {
  current: string;
  isDefault: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    saveBackgroundAction,
    EMPTY,
  );
  const [resetting, startTransition] = useTransition();

  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (state.status === "success") {
      toast(state.message, "ok");
      router.refresh();
    }
    if (state.status === "error") toast(state.message, "err");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function reset() {
    startTransition(async () => {
      const result = await resetBackgroundAction();
      toast(result.message, result.ok ? "ok" : "err");
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="stack">
      {/* ==================================================
          SU ANKI ARKA PLAN
          ================================================== */}
      <div className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Şu anki arka plan</h2>
          <span className={`badge ${isDefault ? "badge--muted" : "badge--ok"}`}>
            <span className="dot" aria-hidden="true" />
            {isDefault ? "Varsayılan" : "Özel görsel"}
          </span>
        </div>

        <div className="panel-body">
          {/*
            Onizleme GERCEK ORANDA (16/9) gosteriliyor.
            Kare bir kutuda gosterilseydi, girisde ekrani
            kaplayan bir gorselin kenarlarindan ne kadarinin
            kirpildigi anlasilmazdi.
          */}
          <div className="bg-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current} alt="Şu anki arka plan" />
          </div>

          <p
            className="mono text-[0.75rem]"
            style={{
              marginTop: "0.75rem",
              color: "var(--color-faint)",
              overflowWrap: "anywhere",
            }}
          >
            {current}
          </p>

          {!isDefault && (
            <div className="actions" style={{ marginTop: "0.875rem" }}>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={reset}
                disabled={resetting}
              >
                {resetting ? "Alınıyor…" : "Varsayılana dön"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ==================================================
          YENI ARKA PLAN
          ================================================== */}
      <form action={formAction} className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Yeni arka plan</h2>
        </div>

        <div className="panel-body flex flex-col gap-3.5">
          <ImageUrlField
            name="imageUrl"
            label="Görsel adresi"
            defaultValue={isDefault ? "" : current}
            required
            hint="Medya sayfasından yükleyip URL butonuyla adresi kopyalayın. Geniş (yatay) bir görsel seçin — giriş ekranında tüm ekranı kaplar."
          />

          <div className="actions">
            <button
              type="submit"
              className="btn btn--gold btn--sm"
              disabled={pending}
            >
              {pending ? "Kaydediliyor…" : "Arka planı değiştir"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
