import { LEGAL_WIDGETS, type LegalWidget } from "./registry";
import { isSafeRelativePath } from "../security/safe-path";

// ============================================================
//  YASAL METIN — GUVENLI MARKDOWN AYRISTIRICI
//
//  Panelden girilen metin HTML olarak BASILMAZ. Bilinen kucuk
//  bir soz dizimi agaca cevrilir, React bu agaci ogelere
//  donusturur; ham HTML, script, stil yazilamaz.
//
//  Desteklenen:
//    ## Baslik            ### Alt baslik
//    - madde              1. numarali madde
//    **kalin**            [metin](/site-ici-yol | https://... | mailto:...)
//    {{YER_TUTUCU}}       (bkz. registry.ts)
//    Bos satir paragraf ayirir.
//
//  Baglanti adresi bu uc bicimden biri degilse baglanti
//  kurulmaz, yalnizca metni gosterilir (javascript: vb.).
// ============================================================

export type LegalInline =
  | { type: "text"; value: string }
  | { type: "strong"; children: LegalInline[] }
  | { type: "link"; href: string; children: LegalInline[] };

export type LegalBlock =
  | { type: "h2" | "h3" | "p"; children: LegalInline[] }
  | { type: "ul" | "ol"; items: LegalInline[][] }
  | { type: "widget"; name: LegalWidget };

const PLACEHOLDER_RE = /\{\{\s*([A-Z_]+)\s*\}\}/g;

function placeholdersIn(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER_RE)].map((m) => m[1]!);
}

function substitute(text: string, values: Record<string, string>): string {
  return text.replace(PLACEHOLDER_RE, (_, name: string) => values[name] ?? "");
}

/** Deger bekleyen ama bos kalan yer tutucu var mi? */
function hasEmptyPlaceholder(text: string, values: Record<string, string>): boolean {
  return placeholdersIn(text).some((name) => !values[name]);
}

/**
 * Guvenli baglanti adresi mi?
 *
 * GUVENLIK (OWASP A01/A03 — acik yonlendirme):
 *   "/\evil.com" ve "//evil.com" tarayicida BASKA SITEYE gider
 *   (ters egik cizgi "/" gibi yorumlanir). Bosluk ve kontrol
 *   karakterleri de reddedilir ("java\tscript:" gibi hileler).
 */
export function isSafeLegalHref(href: string): boolean {
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f\\]/.test(href)) return false;
  if (href.startsWith("/")) return isSafeRelativePath(href);
  return /^https?:\/\/[^/]/i.test(href) || /^mailto:[^\s]+$/i.test(href);
}

function parseInline(src: string, values: Record<string, string>): LegalInline[] {
  const out: LegalInline[] = [];
  let buffer = "";
  let i = 0;

  // GUVENLIK (OWASP A04 — DoS): kapanmamis "**" veya "[" icin
  // her seferinde metnin sonuna kadar aramak karesel sure alir;
  // 100 bin karakterlik "[[[[..." sayfayi kilitlerdi. Bir kez
  // bulunamayan kapanis sonraki konumlarda da bulunamaz —
  // bayrakla bir daha aranmaz, ayristirma dogrusal kalir.
  let noStrongClose = false;
  let noLinkClose = false;

  const flush = () => {
    if (buffer) out.push({ type: "text", value: substitute(buffer, values) });
    buffer = "";
  };

  while (i < src.length) {
    if (!noStrongClose && src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end === -1) noStrongClose = true;
      if (end > i + 2) {
        flush();
        out.push({ type: "strong", children: parseInline(src.slice(i + 2, end), values) });
        i = end + 2;
        continue;
      }
    }

    if (!noLinkClose && src[i] === "[") {
      const close = src.indexOf("](", i + 1);
      const end = close === -1 ? -1 : src.indexOf(")", close + 2);
      // "](" konumu i ile birlikte artar; burada yoksa ileride de yok.
      if (end === -1) noLinkClose = true;
      if (close !== -1 && end !== -1) {
        const label = src.slice(i + 1, close);
        const href = substitute(src.slice(close + 2, end).trim(), values);
        flush();
        const children = parseInline(label, values);
        if (isSafeLegalHref(href)) out.push({ type: "link", href, children });
        else out.push(...children);
        i = end + 1;
        continue;
      }
    }

    buffer += src[i];
    i += 1;
  }

  flush();
  return out;
}

const WIDGET_LINE_RE = /^\{\{\s*([A-Z_]+)\s*\}\}$/;

export function parseLegalMarkdown(
  source: string,
  values: Record<string, string> = {},
): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");

  let paragraph: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(" ").trim();
    paragraph = [];
    if (!text) return;

    const widget = WIDGET_LINE_RE.exec(text)?.[1];
    if (widget && (LEGAL_WIDGETS as readonly string[]).includes(widget)) {
      blocks.push({ type: "widget", name: widget as LegalWidget });
      return;
    }

    if (hasEmptyPlaceholder(text, values)) return;
    blocks.push({ type: "p", children: parseInline(text, values) });
  };

  const flushList = () => {
    if (!list) return;
    const items = list.items
      .filter((item) => !hasEmptyPlaceholder(item, values))
      .map((item) => parseInline(item, values));
    if (items.length > 0) blocks.push({ type: list.type, items });
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^(#{2,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const text = heading[2]!;
      if (!hasEmptyPlaceholder(text, values)) {
        blocks.push({ type: heading[1] === "##" ? "h2" : "h3", children: parseInline(text, values) });
      }
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    const item = bullet ?? numbered;
    if (item) {
      flushParagraph();
      const type = bullet ? "ul" : "ol";
      if (list && list.type !== type) flushList();
      if (!list) list = { type, items: [] };
      list.items.push(item[1]!);
      continue;
    }

    // Liste maddesinin alt satira tasan devami.
    if (list && /^\s{2,}/.test(raw)) {
      list.items[list.items.length - 1] += ` ${line}`;
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}
