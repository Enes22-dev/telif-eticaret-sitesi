import { getSitemapEntries } from "@telif-eticaret/core";
import { SITE_URL } from "@/lib/seo";

// ============================================================
//  llms.txt  —  https://llmstxt.org
//
//  Buyuk dil modellerine siteyi ozetleyen, makinece okunabilir
//  bir giris dosyasi. robots.txt gibi koke servis edilir.
//  Icerik markdown; yalnizca PUBLIC sayfalari listeler.
// ============================================================

export const revalidate = 3600;

export async function GET() {
  const base = SITE_URL;
  const { collections } = await getSitemapEntries();

  const collectionLines = collections
    .map((c) => `- [${c.slug}](${base}/koleksiyon/${c.slug})`)
    .join("\n");

  const body = `# (Telif)-ETicaret-Sitesi

> Premium nargile takımları, geleneksel gövdeler ve el yapımı aksesuarlar satan
> Türkiye merkezli e-ticaret sitesi; Türkiye'ye ve yurt dışına teslimat yapar.
> (Telif)-ETicaret-Sitesi, demo-klasik, demo-modern ve demo-sade koleksiyonları ile "Atölye" bölümünde kişiye özel
> nargile tasarımı sunar. Tütün mamulü satışı yapılmaz.

Site dört dilde yayındadır: Türkçe (öneksiz, ör. ${base}/kvkk), İngilizce
(${base}/en/...), Rusça (${base}/ru/...), Arapça (${base}/ar/...).
Adres segmentleri her dilde aynıdır; yalnızca dil öneki değişir.

## Ana sayfalar

- [Ana sayfa](${base}/)
- [Atölye — kendi nargileni tasarla](${base}/atolye)
- [Hakkımızda](${base}/hakkimizda)
- [İletişim](${base}/iletisim)
- [Sipariş takibi](${base}/siparis-takip)

## Koleksiyonlar
${collectionLines || "- (henüz yayında koleksiyon yok)"}

## Kurumsal ve yasal

- [Satıcı bilgileri](${base}/satici-bilgileri)
- [Mesafeli satış sözleşmesi](${base}/mesafeli-satis-sozlesmesi)
- [Kargo & teslimat](${base}/kargo-teslimat)
- [İade & değişim](${base}/iade-degisim)
- [KVKK aydınlatma metni](${base}/kvkk)
- [Gizlilik politikası](${base}/gizlilik)
- [Çerez politikası](${base}/cerez-politikasi)

## Diğer

- [Site haritası](${base}/sitemap.xml)
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
