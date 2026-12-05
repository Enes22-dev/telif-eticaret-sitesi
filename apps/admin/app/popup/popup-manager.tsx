"use client";

import { useEffect, useState, useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createPopupAction,
  updatePopupAction,
  togglePopupAction,
  deletePopupAction,
  type PopupState,
} from "./actions";
import { ImageUrlField } from "@/components/image-url-field";
import { ConfirmAction, type ActionResult } from "@/components/confirm-action";
import { useToast } from "@/components/toast";

// ============================================================
//  TANITIM PENCERESI YONETIMI
//
//  Ayni anda birden fazla pencere aktif olabilir ama
//  ziyaretciye YALNIZCA BIRI gosterilir (en son guncellenen).
//  Bu, arayuzde acikca uyariliyor — yonetici "neden diger
//  penceremi gormuyorum" diye sasirmasin.
// ============================================================

type Popup = {
  id: string;
  title: string;
  /** Cok dilli icerik — bkz. "Çeviriler" katlanır paneli asagida. */
  titleRu: string | null;
  titleEn: string | null;
  titleAr: string | null;
  description: string | null;
  descriptionRu: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  /** Dile ozel medya — bos ise Turkce mediaUrl'e donulur. */
  mediaUrlRu: string | null;
  mediaUrlEn: string | null;
  mediaUrlAr: string | null;
  linkUrl: string | null;
  buttonLabel: string | null;
  buttonLabelRu: string | null;
  buttonLabelEn: string | null;
  buttonLabelAr: string | null;
  buttonUrl: string | null;
  delaySeconds: number;
  autoCloseSeconds: number;
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
};

const INITIAL: PopupState = { status: "idle" };

async function deleteAdapter(formData: FormData): Promise<ActionResult> {
  const result = await deletePopupAction(INITIAL, formData);
  return {
    ok: result.status === "success",
    message:
      result.status === "success" || result.status === "error"
        ? result.message
        : "İşlem tamamlanamadı.",
  };
}

export function PopupManager({ popups }: { popups: Popup[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Popup | null>(null);
  const [creating, setCreating] = useState(false);
  const [pending, startTransition] = useTransition();

  const activeCount = popups.filter((p) => p.isActive).length;

  function toggle(id: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", id);
      const result = await togglePopupAction(INITIAL, fd);
      if (result.status === "success" || result.status === "error") {
        toast(result.message, result.status === "success" ? "ok" : "err");
      }
      router.refresh();
    });
  }

  if (creating || editing) {
    return (
      <PopupForm
        popup={editing}
        onDone={() => {
          setCreating(false);
          setEditing(null);
          router.refresh();
        }}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
          {popups.length} pencere · {activeCount} aktif
        </p>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="btn btn--gold btn--sm"
        >
          Yeni pencere
        </button>
      </div>

      {activeCount > 1 && (
        <div className="notice notice--warn">
          Birden fazla pencere aktif. Ziyaretçiye yalnızca <strong>en son
          güncellenen</strong> gösterilir. Karışıklığı önlemek için
          kullanmadıklarınızı kapatın.
        </div>
      )}

      {popups.length === 0 ? (
        <div className="panel">
          <p className="empty">
            Henüz tanıtım penceresi eklenmemiş. Ana sayfada hiçbir pencere
            gösterilmiyor.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {popups.map((p) => (
            <article key={p.id} className="panel">
              <div className="flex gap-3 p-3.5">
                <div
                  className="h-20 w-28 flex-none overflow-hidden rounded"
                  style={{ background: "var(--color-ink)" }}
                >
                  {p.mediaType === "VIDEO" ? (
                    <video
                      src={p.mediaUrl}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.mediaUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className="truncate text-sm"
                        style={{ color: "var(--color-text)" }}
                      >
                        {p.title}
                      </p>
                      {p.description && (
                        <p
                          className="truncate text-[0.6875rem]"
                          style={{ color: "var(--color-dim)" }}
                        >
                          {p.description}
                        </p>
                      )}
                    </div>

                    <span
                      className={`badge ${p.isActive ? "badge--ok" : "badge--muted"}`}
                    >
                      <span className="dot" aria-hidden="true" />
                      {p.isActive ? "Aktif" : "Kapalı"}
                    </span>
                  </div>

                  <p
                    className="mt-2 text-[0.6875rem]"
                    style={{ color: "var(--color-faint)" }}
                  >
                    {p.delaySeconds}sn sonra açılır
                    {p.autoCloseSeconds > 0
                      ? ` · ${p.autoCloseSeconds}sn sonra kapanır`
                      : " · elle kapatılır"}
                    {p.mediaType === "VIDEO" ? " · video" : " · görsel"}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-2 border-t px-3.5 py-2.5"
                style={{ borderColor: "var(--color-line)" }}
              >
                <button
                  type="button"
                  onClick={() => toggle(p.id)}
                  disabled={pending}
                  className="btn btn--sm"
                  style={{
                    background: p.isActive ? "var(--color-ok)" : "transparent",
                    color: p.isActive ? "#0c0c0d" : "var(--color-dim)",
                    borderColor: p.isActive
                      ? "var(--color-ok)"
                      : "var(--color-line)",
                  }}
                >
                  {p.isActive ? "Aktif" : "Kapalı"}
                </button>

                <span className="flex-1" />

                <button
                  type="button"
                  onClick={() => setEditing(p)}
                  className="btn btn--ghost btn--sm"
                >
                  Düzenle
                </button>

                <ConfirmAction
                  action={deleteAdapter}
                  fields={{ id: p.id }}
                  title="Pencereyi sil"
                  message={`"${p.title}" tanıtım penceresini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`}
                  triggerLabel="Sil"
                  triggerClassName="link"
                  confirmLabel="Sil"
                  pendingLabel="Siliniyor…"
                  onDone={() => router.refresh()}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
//  FORM
// ============================================================

function PopupForm({
  popup,
  onDone,
  onCancel,
}: {
  popup: Popup | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const [state, formAction, pending] = useActionState(
    popup ? updatePopupAction : createPopupAction,
    INITIAL,
  );

  const [mediaType, setMediaType] = useState<"IMAGE" | "VIDEO">(
    popup?.mediaType ?? "IMAGE",
  );

  useEffect(() => {
    if (state.status === "success") {
      toast(state.message, "ok");
      onDone();
    }
    if (state.status === "error") toast(state.message, "err");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const fe = state.status === "error" ? state.fieldErrors : undefined;

  function isoDate(d: Date | null): string {
    if (!d) return "";
    // datetime-local input formati: YYYY-MM-DDTHH:mm
    return new Date(d).toISOString().slice(0, 16);
  }

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">
          {popup ? "Pencereyi düzenle" : "Yeni tanıtım penceresi"}
        </h2>
      </div>

      <div className="panel-body flex flex-col gap-4">
        {popup && <input type="hidden" name="id" value={popup.id} />}

        {state.status === "error" && (
          <div className="notice notice--error">{state.message}</div>
        )}

        <div className="field">
          <label className="label" htmlFor="popup-title">
            Başlık *
          </label>
          <input
            id="popup-title"
            name="title"
            className="input"
            defaultValue={popup?.title ?? ""}
            maxLength={100}
            required
          />
          {fe?.title && <span className="error">{fe.title[0]}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="popup-desc">
            Açıklama
          </label>
          <textarea
            id="popup-desc"
            name="description"
            className="textarea"
            defaultValue={popup?.description ?? ""}
            maxLength={300}
          />
        </div>

        {/* MEDYA TURU */}
        <div className="field">
          <label className="label">Medya türü</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMediaType("IMAGE")}
              className="btn btn--sm flex-1"
              style={{
                background:
                  mediaType === "IMAGE" ? "var(--color-gold)" : "transparent",
                color: mediaType === "IMAGE" ? "#0c0c0d" : "var(--color-dim)",
                borderColor:
                  mediaType === "IMAGE"
                    ? "var(--color-gold)"
                    : "var(--color-line)",
              }}
            >
              Görsel
            </button>
            <button
              type="button"
              onClick={() => setMediaType("VIDEO")}
              className="btn btn--sm flex-1"
              style={{
                background:
                  mediaType === "VIDEO" ? "var(--color-gold)" : "transparent",
                color: mediaType === "VIDEO" ? "#0c0c0d" : "var(--color-dim)",
                borderColor:
                  mediaType === "VIDEO"
                    ? "var(--color-gold)"
                    : "var(--color-line)",
              }}
            >
              Video
            </button>
          </div>
          <input type="hidden" name="mediaType" value={mediaType} />
          <span className="hint">
            Video sessiz ve döngüde oynar, tıklanınca yönlendirir.
          </span>
        </div>

        <ImageUrlField
          name="mediaUrl"
          label={mediaType === "VIDEO" ? "Video *" : "Görsel *"}
          defaultValue={popup?.mediaUrl ?? ""}
          required
          error={fe?.mediaUrl?.[0]}
          hint={
            mediaType === "VIDEO"
              ? "Medya sayfasından MP4/WebM yükleyip adresi kopyalayın (en fazla 10 MB). Kısa, sessiz bir klip olsun — ziyaretçi beklemesin."
              : "Medya sayfasından yükleyip URL butonuyla adresi kopyalayın."
          }
        />

        {/* ==================================================
            COK DILLI ICERIK — Rusca / Ingilizce / Arapca
            (Enes talebi). Panel TURKCE kalir; bunlar musteri
            tarafinda gosterilecek ceviri metinleri VE dile ozel
            gorsel/video adresleri. Medya bos birakilirsa yukaridaki
            Turkce gorsele DONULUR — her dil icin ayri gorsel
            hazirlamak zorunlu degil, yalnizca mumkun.
            ================================================== */}
        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">Çeviriler</span>
            <span className="hint">Rusça · İngilizce · Arapça — isteğe bağlı</span>
          </summary>

          <div className="panel-body flex flex-col gap-4">
            <div className="field">
              <label className="label" htmlFor="popup-title-ru">
                Başlık (Rusça)
              </label>
              <input
                id="popup-title-ru"
                name="titleRu"
                className="input"
                defaultValue={popup?.titleRu ?? ""}
                maxLength={100}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="popup-desc-ru">
                Açıklama (Rusça)
              </label>
              <textarea
                id="popup-desc-ru"
                name="descriptionRu"
                className="textarea"
                defaultValue={popup?.descriptionRu ?? ""}
                maxLength={300}
              />
            </div>
            <ImageUrlField
              name="mediaUrlRu"
              label="Görsel / video (Rusça)"
              defaultValue={popup?.mediaUrlRu ?? ""}
              hint="Boş bırakılırsa yukarıdaki Türkçe görsel/video kullanılır."
            />
            <div className="field">
              <label className="label" htmlFor="popup-btn-label-ru">
                Buton metni (Rusça)
              </label>
              <input
                id="popup-btn-label-ru"
                name="buttonLabelRu"
                className="input"
                defaultValue={popup?.buttonLabelRu ?? ""}
                maxLength={40}
              />
            </div>

            <div
              className="h-px w-full"
              style={{ background: "var(--color-line)" }}
            />

            <div className="field">
              <label className="label" htmlFor="popup-title-en">
                Başlık (İngilizce)
              </label>
              <input
                id="popup-title-en"
                name="titleEn"
                className="input"
                defaultValue={popup?.titleEn ?? ""}
                maxLength={100}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="popup-desc-en">
                Açıklama (İngilizce)
              </label>
              <textarea
                id="popup-desc-en"
                name="descriptionEn"
                className="textarea"
                defaultValue={popup?.descriptionEn ?? ""}
                maxLength={300}
              />
            </div>
            <ImageUrlField
              name="mediaUrlEn"
              label="Görsel / video (İngilizce)"
              defaultValue={popup?.mediaUrlEn ?? ""}
              hint="Boş bırakılırsa yukarıdaki Türkçe görsel/video kullanılır."
            />
            <div className="field">
              <label className="label" htmlFor="popup-btn-label-en">
                Buton metni (İngilizce)
              </label>
              <input
                id="popup-btn-label-en"
                name="buttonLabelEn"
                className="input"
                defaultValue={popup?.buttonLabelEn ?? ""}
                maxLength={40}
              />
            </div>

            <div
              className="h-px w-full"
              style={{ background: "var(--color-line)" }}
            />

            <div className="field">
              <label className="label" htmlFor="popup-title-ar">
                Başlık (Arapça)
              </label>
              <input
                id="popup-title-ar"
                name="titleAr"
                className="input"
                dir="rtl"
                defaultValue={popup?.titleAr ?? ""}
                maxLength={100}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="popup-desc-ar">
                Açıklama (Arapça)
              </label>
              <textarea
                id="popup-desc-ar"
                name="descriptionAr"
                className="textarea"
                dir="rtl"
                defaultValue={popup?.descriptionAr ?? ""}
                maxLength={300}
              />
            </div>
            <ImageUrlField
              name="mediaUrlAr"
              label="Görsel / video (Arapça)"
              defaultValue={popup?.mediaUrlAr ?? ""}
              hint="Boş bırakılırsa yukarıdaki Türkçe görsel/video kullanılır."
            />
            <div className="field">
              <label className="label" htmlFor="popup-btn-label-ar">
                Buton metni (Arapça)
              </label>
              <input
                id="popup-btn-label-ar"
                name="buttonLabelAr"
                className="input"
                dir="rtl"
                defaultValue={popup?.buttonLabelAr ?? ""}
                maxLength={40}
              />
            </div>
          </div>
        </details>

        <div className="field">
          <label className="label" htmlFor="popup-link">
            Medyaya tıklanınca gidilecek sayfa
          </label>
          <input
            id="popup-link"
            name="linkUrl"
            className="input mono"
            defaultValue={popup?.linkUrl ?? ""}
            placeholder="/koleksiyon/demo-sade"
            maxLength={300}
          />
          <span className="hint">
            Boş bırakılırsa medya tıklanabilir olmaz. Yalnızca site içi yol.
          </span>
          {fe?.linkUrl && <span className="error">{fe.linkUrl[0]}</span>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="popup-btn-label">
              Buton metni
            </label>
            <input
              id="popup-btn-label"
              name="buttonLabel"
              className="input"
              defaultValue={popup?.buttonLabel ?? ""}
              placeholder="Kampanyayı gör"
              maxLength={40}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="popup-btn-url">
              Buton bağlantısı
            </label>
            <input
              id="popup-btn-url"
              name="buttonUrl"
              className="input mono"
              defaultValue={popup?.buttonUrl ?? ""}
              placeholder="/koleksiyon/telif-eticaret"
              maxLength={300}
            />
            {fe?.buttonUrl && <span className="error">{fe.buttonUrl[0]}</span>}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="popup-delay">
              Kaç saniye sonra açılsın
            </label>
            <input
              id="popup-delay"
              name="delaySeconds"
              type="number"
              min={0}
              max={60}
              className="input mono"
              defaultValue={popup?.delaySeconds ?? 3}
              style={{ width: "6rem" }}
            />
            <span className="hint">0–60 saniye. Önerilen: 3–5.</span>
          </div>

          <div className="field">
            <label className="label" htmlFor="popup-autoclose">
              Kaç saniye sonra kapansın
            </label>
            <input
              id="popup-autoclose"
              name="autoCloseSeconds"
              type="number"
              min={0}
              max={120}
              className="input mono"
              defaultValue={popup?.autoCloseSeconds ?? 0}
              style={{ width: "6rem" }}
            />
            <span className="hint">
              0 = kapanmaz, ziyaretçi X ile kapatır.
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="popup-start">
              Başlangıç tarihi
            </label>
            <input
              id="popup-start"
              name="startsAt"
              type="datetime-local"
              className="input"
              defaultValue={isoDate(popup?.startsAt ?? null)}
            />
            <span className="hint">Boş = hemen başlar.</span>
          </div>

          <div className="field">
            <label className="label" htmlFor="popup-end">
              Bitiş tarihi
            </label>
            <input
              id="popup-end"
              name="endsAt"
              type="datetime-local"
              className="input"
              defaultValue={isoDate(popup?.endsAt ?? null)}
            />
            <span className="hint">Boş = süresiz.</span>
          </div>
        </div>

        <label className="check">
          <input
            type="checkbox"
            name="isActive"
            className="checkbox"
            defaultChecked={popup?.isActive ?? false}
          />
          Aktif (ana sayfada göster)
        </label>
      </div>

      <div
        className="flex items-center gap-2 border-t p-3.5"
        style={{ borderColor: "var(--color-line)" }}
      >
        <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
        <button type="button" onClick={onCancel} className="btn btn--ghost btn--sm">
          Vazgeç
        </button>
      </div>
    </form>
  );
}
