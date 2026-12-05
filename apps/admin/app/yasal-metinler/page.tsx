import type { Metadata } from "next";
import Link from "next/link";
import {
  LEGAL_DOCUMENT_LABELS,
  LEGAL_LOCALE_LABELS,
  LEGAL_LOCALES,
  LEGAL_SLUGS,
} from "@telif-eticaret/core";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listLegalDocuments, type LegalDocumentStatus } from "./actions";

// ============================================================
//  YASAL METINLER — LISTE
//
//  Her belgenin her dildeki durumu: varsayilan metin mi,
//  panelde duzenlenmis mi, bos mu (Turkceye dusuyor). Turkce
//  metin cevirisinden SONRA degistiyse uyari cikar — ceviri
//  guncel olmayabilir.
//
//  Guvenlik: guardAdminPage + listLegalDocuments icindeki
//  requireAdmin (MADDE 1.2).
// ============================================================

export const metadata: Metadata = { title: "Yasal Metinler" };
export const dynamic = "force-dynamic";

function formatDate(d: Date): string {
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function StatusBadge({ doc, tr }: { doc: LegalDocumentStatus; tr: LegalDocumentStatus }) {
  if (doc.isCustom && !doc.content?.trim()) {
    return <span className="badge badge--danger">Boş — Türkçe gösterilir</span>;
  }
  if (doc.locale !== "tr" && tr.isCustom && tr.updatedAt > doc.updatedAt) {
    return <span className="badge badge--warn">Türkçe metin daha yeni</span>;
  }
  if (doc.isCustom) {
    return <span className="badge badge--ok">Düzenlendi · {formatDate(doc.updatedAt)}</span>;
  }
  return <span className="badge badge--muted">Varsayılan metin</span>;
}

export default async function YasalMetinlerPage() {
  await guardAdminPage();

  const docs = await listLegalDocuments();

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-base" style={{ color: "var(--color-text)" }}>
            Yasal Metinler
          </h1>
          <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
            KVKK, gizlilik, mesafeli satış ve çerez metinlerini her dil için ayrı
            düzenleyin. Düzenlenmemiş diller hazır çeviriyi gösterir.
          </p>
        </div>

        {LEGAL_SLUGS.map((slug) => {
          const rows = docs.filter((d) => d.slug === slug);
          const tr = rows.find((d) => d.locale === "tr")!;

          return (
            <section key={slug} className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{LEGAL_DOCUMENT_LABELS[slug]}</h2>
                <Link href={`/yasal-metinler/${slug}`} className="btn btn--gold btn--sm">
                  Düzenle
                </Link>
              </div>

              <div className="panel-body grid gap-2 text-sm">
                {LEGAL_LOCALES.map((locale) => {
                  const doc = rows.find((d) => d.locale === locale)!;
                  return (
                    <Link
                      key={locale}
                      href={`/yasal-metinler/${slug}?dil=${locale}`}
                      className="flex items-center justify-between gap-3"
                      style={{ color: "var(--color-text)" }}
                    >
                      <span>{LEGAL_LOCALE_LABELS[locale]}</span>
                      <StatusBadge doc={doc} tr={tr} />
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </AdminShell>
  );
}
