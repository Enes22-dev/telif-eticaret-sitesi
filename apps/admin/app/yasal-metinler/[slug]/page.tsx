import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getPublicSettings,
  isLegalLocale,
  isLegalSlug,
  legalPlaceholderValues,
  LEGAL_DEFAULTS,
  LEGAL_DOCUMENT_LABELS,
} from "@telif-eticaret/core";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listLegalDocuments } from "../actions";
import { LegalEditor } from "./legal-editor";

// ============================================================
//  YASAL METIN — DIL BAZLI DUZENLEYICI
// ============================================================

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: isLegalSlug(slug) ? LEGAL_DOCUMENT_LABELS[slug] : "Yasal Metinler" };
}

export default async function YasalMetinDuzenlePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ dil?: string }>;
}) {
  await guardAdminPage();

  const [{ slug }, { dil }] = await Promise.all([params, searchParams]);
  if (!isLegalSlug(slug)) notFound();

  const [all, settings] = await Promise.all([listLegalDocuments(), getPublicSettings()]);
  const docs = all
    .filter((d) => d.slug === slug)
    .map((d) => ({
      locale: d.locale,
      content: d.content ?? LEGAL_DEFAULTS[slug][d.locale],
      isCustom: d.isCustom,
      updatedAt: d.updatedAt.toISOString(),
    }));

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <Link
            href="/yasal-metinler"
            className="text-[0.6875rem]"
            style={{ color: "var(--color-faint)" }}
          >
            ← Yasal Metinler
          </Link>
          <h1 className="mt-1 text-base" style={{ color: "var(--color-text)" }}>
            {LEGAL_DOCUMENT_LABELS[slug]}
          </h1>
          <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
            Sitedeki adres: /{slug} · Diğer diller: /en/{slug}, /ru/{slug}, /ar/{slug}
          </p>
        </div>

        <LegalEditor
          slug={slug}
          docs={docs}
          initialLocale={dil && isLegalLocale(dil) ? dil : "tr"}
          placeholderValues={legalPlaceholderValues(settings)}
        />
      </div>
    </AdminShell>
  );
}
