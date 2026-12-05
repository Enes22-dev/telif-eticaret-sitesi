"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LEGAL_LOCALE_LABELS,
  LEGAL_LOCALES,
  LEGAL_PLACEHOLDER_HELP,
  parseLegalMarkdown,
  type LegalBlock,
  type LegalInline,
  type LegalLocale,
  type LegalSlug,
} from "@telif-eticaret/core/legal";
import { useToast } from "@/components/toast";
import {
  resetLegalDocumentAction,
  saveLegalDocumentAction,
  type LegalState,
} from "../actions";

// ============================================================
//  YASAL METIN DUZENLEYICI
//
//  Her dil ayri bir form: bir dili kaydetmek digerlerindeki
//  kaydedilmemis degisiklikleri etkilemez (sekmeler gizlenir,
//  kaldirilmaz). Onizleme storefront ile AYNI ayristiriciyi
//  kullanir; yer tutucular guncel site ayarlariyla doldurulur.
// ============================================================

type Doc = {
  locale: LegalLocale;
  content: string;
  isCustom: boolean;
  updatedAt: string;
};

const initial: LegalState = { status: "idle" };

function PreviewInline({ nodes }: { nodes: LegalInline[] }) {
  return nodes.map((n, i) => {
    if (n.type === "text") return n.value;
    if (n.type === "strong") {
      return (
        <strong key={i} style={{ color: "var(--color-text)" }}>
          <PreviewInline nodes={n.children} />
        </strong>
      );
    }
    return (
      <a
        key={i}
        href={n.href}
        onClick={(e) => e.preventDefault()}
        title={n.href}
        style={{ color: "var(--color-gold)", textDecoration: "underline" }}
      >
        <PreviewInline nodes={n.children} />
      </a>
    );
  });
}

function Preview({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed" style={{ color: "var(--color-dim)" }}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return (
              <h2 key={i} className="mt-3 text-base" style={{ color: "var(--color-text)" }}>
                <PreviewInline nodes={b.children} />
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="mt-1 text-sm" style={{ color: "var(--color-text)" }}>
                <PreviewInline nodes={b.children} />
              </h3>
            );
          case "p":
            return (
              <p key={i}>
                <PreviewInline nodes={b.children} />
              </p>
            );
          case "ul":
          case "ol": {
            const Tag = b.type;
            return (
              <Tag
                key={i}
                className="flex flex-col gap-1 ps-5"
                style={{ listStyle: b.type === "ul" ? "disc" : "decimal" }}
              >
                {b.items.map((item, j) => (
                  <li key={j}>
                    <PreviewInline nodes={item} />
                  </li>
                ))}
              </Tag>
            );
          }
          case "widget":
            return (
              <div key={i} className="notice">
                [Çerez onayını geri alma düğmesi burada görünür]
              </div>
            );
        }
      })}
    </div>
  );
}

function LocaleForm({
  slug,
  doc,
  placeholderValues,
}: {
  slug: LegalSlug;
  doc: Doc;
  placeholderValues: Record<string, string>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [content, setContent] = useState(doc.content);
  const [preview, setPreview] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [saveState, saveAction, saving] = useActionState(saveLegalDocumentAction, initial);
  const [resetState, resetAction, resetting] = useActionState(resetLegalDocumentAction, initial);

  useEffect(() => {
    if (saveState.status === "success") {
      toast(saveState.message);
      router.refresh();
    }
  }, [saveState, toast, router]);

  useEffect(() => {
    // Yenileme sonrasi isCustom degisir → form key'i degisir ve
    // varsayilan metinle YENIDEN kurulur; burada state sifirlanmaz.
    if (resetState.status === "success") {
      toast(resetState.message);
      router.refresh();
    }
  }, [resetState, toast, router]);

  const blocks = useMemo(
    () => (preview ? parseLegalMarkdown(content, placeholderValues) : []),
    [preview, content, placeholderValues],
  );

  const dirty = content !== doc.content;
  const rtl = doc.locale === "ar";
  const error =
    saveState.status === "error"
      ? saveState.message
      : resetState.status === "error"
        ? resetState.message
        : null;

  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          {LEGAL_LOCALE_LABELS[doc.locale]}
          {doc.isCustom ? " · panelde düzenlendi" : " · hazır metin"}
          {dirty && " · kaydedilmemiş değişiklik var"}
        </span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPreview((p) => !p)}>
          {preview ? "Düzenlemeye dön" : "Önizleme"}
        </button>
      </div>

      <div className="panel-body flex flex-col gap-4">
        {error && <div className="notice notice--error">{error}</div>}

        {preview ? (
          <div dir={rtl ? "rtl" : "ltr"} lang={doc.locale}>
            {blocks.length > 0 ? (
              <Preview blocks={blocks} />
            ) : (
              <p className="hint">
                {doc.locale === "tr"
                  ? "Metin boş."
                  : "Metin boş — sitede bu dilde Türkçe metin gösterilecek."}
              </p>
            )}
          </div>
        ) : (
          <form action={saveAction} className="flex flex-col gap-3">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="locale" value={doc.locale} />
            <textarea
              name="content"
              className="textarea"
              dir={rtl ? "rtl" : "ltr"}
              lang={doc.locale}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={28}
              spellCheck
              style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.8125rem", lineHeight: 1.6 }}
            />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn btn--gold btn--sm" disabled={saving || !dirty}>
                {saving ? "Kaydediliyor…" : "Kaydet"}
              </button>
              {dirty && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setContent(doc.content)}
                >
                  Değişiklikleri geri al
                </button>
              )}
            </div>
          </form>
        )}

        {doc.isCustom && (
          <form action={resetAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="locale" value={doc.locale} />
            {confirmReset ? (
              <>
                <span className="hint">
                  Panelde kaydedilen metin silinip hazır metne dönülecek. Emin misiniz?
                </span>
                <button type="submit" className="btn btn--danger btn--sm" disabled={resetting}>
                  Evet, varsayılana dön
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirmReset(false)}>
                  Vazgeç
                </button>
              </>
            ) : (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirmReset(true)}>
                Varsayılan metne dön
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

export function LegalEditor({
  slug,
  docs,
  initialLocale,
  placeholderValues,
}: {
  slug: LegalSlug;
  docs: Doc[];
  initialLocale: LegalLocale;
  placeholderValues: Record<string, string>;
}) {
  const [active, setActive] = useState<LegalLocale>(initialLocale);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dil">
          {LEGAL_LOCALES.map((locale) => (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={active === locale}
              onClick={() => setActive(locale)}
              className="btn btn--sm"
              style={{
                background: active === locale ? "var(--color-gold)" : "transparent",
                color: active === locale ? "#0c0c0d" : "var(--color-dim)",
                borderColor: active === locale ? "var(--color-gold)" : "var(--color-line)",
              }}
            >
              {LEGAL_LOCALE_LABELS[locale]}
            </button>
          ))}
        </div>

        {docs.map((doc) => (
          <div key={doc.locale} hidden={doc.locale !== active}>
            <LocaleForm
              key={`${doc.isCustom}-${doc.updatedAt}`}
              slug={slug}
              doc={doc}
              placeholderValues={placeholderValues}
            />
          </div>
        ))}
      </div>

      <aside className="panel h-fit">
        <div className="panel-head">
          <span className="panel-title">Yazım kılavuzu</span>
        </div>
        <div className="panel-body flex flex-col gap-3 text-[0.75rem]" style={{ color: "var(--color-dim)" }}>
          <ul className="flex flex-col gap-1.5">
            <li><code>## Başlık</code> — bölüm başlığı</li>
            <li><code>### Alt başlık</code></li>
            <li><code>- madde</code> — madde işaretli liste</li>
            <li><code>1. madde</code> — numaralı liste</li>
            <li><code>**kalın**</code></li>
            <li><code>[metin](/kvkk)</code> — site içi bağlantı (dil otomatik korunur)</li>
            <li><code>[metin](https://…)</code>, <code>[e-posta](mailto:…)</code></li>
            <li>Boş satır paragrafı ayırır.</li>
          </ul>

          <p style={{ color: "var(--color-text)" }}>Otomatik doldurulan alanlar</p>
          <ul className="flex flex-col gap-1.5">
            {Object.entries(LEGAL_PLACEHOLDER_HELP).map(([name, help]) => (
              <li key={name}>
                <code>{`{{${name}}}`}</code> — {help}
                {placeholderValues[name] ? "" : " · şu an boş"}
              </li>
            ))}
            {slug === "cerez-politikasi" && (
              <li>
                <code>{"{{CEREZ_TERCIH_BUTONU}}"}</code> — tek başına bir satırda: onayı geri alma düğmesi
              </li>
            )}
          </ul>
          <p className="hint">
            Değeri boş olan bir alanı içeren paragraf veya madde sitede hiç
            gösterilmez. HTML yazılamaz; güvenlik için düz metne çevrilir.
          </p>
          <p className="hint">
            Türkçe dışındaki bir dili boş kaydederseniz o dilde Türkçe metin ve
            “yalnızca Türkçe yayımlanır” notu gösterilir.
          </p>
        </div>
      </aside>
    </div>
  );
}
