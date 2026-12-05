import Link from "next/link";
import type { ReactNode } from "react";
import {
  getLegalDocument,
  getPublicSettings,
  legalPlaceholderValues,
  parseLegalMarkdown,
  type LegalBlock,
  type LegalInline,
  type LegalSlug,
  type LegalWidget,
} from "@telif-eticaret/core";
import { ContentPage } from "@/components/shop/content-page";
import { getI18n } from "@/i18n/server";

// ============================================================
//  YASAL METIN SAYFASI
//
//  Metin yonetim panelinden (Yasal Metinler) dil bazinda
//  duzenlenir; panelde kayit yoksa koddaki varsayilan ceviri
//  gosterilir (packages/core/src/legal). Metin HTML olarak
//  basilmaz: ayristirici agacini burada React ogelerine
//  ceviriyoruz — panelden script/HTML sokulamaz.
// ============================================================

type Href = (path: string) => string;

function Inline({ nodes, href }: { nodes: LegalInline[]; href: Href }) {
  return nodes.map((node, i) => {
    if (node.type === "text") return node.value;
    if (node.type === "strong") {
      return (
        <strong key={i}>
          <Inline nodes={node.children} href={href} />
        </strong>
      );
    }
    const children = <Inline nodes={node.children} href={href} />;
    if (node.href.startsWith("/")) {
      return (
        <Link key={i} href={href(node.href)}>
          {children}
        </Link>
      );
    }
    const external = /^https?:/i.test(node.href);
    return (
      <a
        key={i}
        href={node.href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  });
}

function Blocks({
  blocks,
  href,
  widgets,
}: {
  blocks: LegalBlock[];
  href: Href;
  widgets: Partial<Record<LegalWidget, ReactNode>>;
}) {
  return blocks.map((block, i) => {
    switch (block.type) {
      case "h2":
        return (
          <h2 key={i}>
            <Inline nodes={block.children} href={href} />
          </h2>
        );
      case "h3":
        return (
          <h3 key={i}>
            <Inline nodes={block.children} href={href} />
          </h3>
        );
      case "p":
        return (
          <p key={i}>
            <Inline nodes={block.children} href={href} />
          </p>
        );
      case "ul":
      case "ol": {
        const Tag = block.type;
        return (
          <Tag key={i}>
            {block.items.map((item, j) => (
              <li key={j}>
                <Inline nodes={item} href={href} />
              </li>
            ))}
          </Tag>
        );
      }
      case "widget":
        return <div key={i}>{widgets[block.name] ?? null}</div>;
    }
  });
}

export async function LegalPage({
  slug,
  title,
  subtitle,
  widgets = {},
}: {
  slug: LegalSlug;
  title: string;
  subtitle?: string;
  widgets?: Partial<Record<LegalWidget, ReactNode>>;
}) {
  const [settings, { locale, href, intl }] = await Promise.all([
    getPublicSettings(),
    getI18n(),
  ]);

  const doc = await getLegalDocument(slug, locale);
  const blocks = parseLegalMarkdown(doc.content, legalPlaceholderValues(settings));

  return (
    <ContentPage
      title={title}
      subtitle={subtitle}
      legal
      legalFallback={doc.fallbackToTurkish}
      updatedAt={doc.updatedAt.toLocaleDateString(intl, {
        month: "long",
        year: "numeric",
      })}
    >
      <Blocks blocks={blocks} href={href} widgets={widgets} />
    </ContentPage>
  );
}
