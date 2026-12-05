import Link from "next/link";
import { getPublicSettings } from "@telif-eticaret/core";
import { ContentPage } from "@/components/shop/content-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ISR — 1 saatte bir yenilenir (statik içerik)
export const revalidate = 3600;

// ============================================================
//  SATICI BILGILERI — MADDE 7 (ETBIS / Mesafeli Sozlesmeler
//  Yonetmeligi)
//
//  Firma unvani, adres, vergi/MERSIS ve iletisim bilgileri
//  sitede ACIKCA bulunmak ZORUNDA. Degerler site ayarlarindan
//  gelir; koda gomulmez. Bir alan bos ise o satir hic
//  gosterilmez — yanlis/eksik bilgi gostermek yerine hic
//  gostermemek yeglenir.
// ============================================================

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.pages.seller.title,
    description: t.pages.seller.metaDescription,
    path: "/satici-bilgileri",
  });
}

export default async function SaticiBilgileriPage() {
  const [s, { t, href }] = await Promise.all([getPublicSettings(), getI18n()]);
  const p = t.pages.seller;

  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value?: string) => {
    if (value && value.trim()) rows.push({ label, value: value.trim() });
  };

  add(p.companyTitle, s.COMPANY_TITLE);
  add(t.contact.address, s.COMPANY_ADDRESS);
  add(t.checkout.taxOffice, s.COMPANY_TAX_OFFICE);
  add(t.checkout.taxNumber, s.COMPANY_TAX_NUMBER);
  add(p.mersis, s.COMPANY_MERSIS);
  add(t.fields.phone, s.COMPANY_PHONE);
  add("WhatsApp", s.COMPANY_WHATSAPP);
  add(t.fields.email, s.COMPANY_EMAIL);

  return (
    <ContentPage
      title={p.title}
      subtitle={p.subtitle}
    >
      {rows.length > 0 ? (
        <dl>
          {rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>
          {p.updatingBefore}{" "}
          <Link href={href("/iletisim")}>{p.updatingLink}</Link>
          {p.updatingAfter}
        </p>
      )}

      {s.ETBIS_URL && (
        <>
          <h2>{p.etbisTitle}</h2>
          <p>
            {p.etbisText}{" "}
            <a href={s.ETBIS_URL} target="_blank" rel="noopener noreferrer">
              {p.etbisLink}
            </a>
            {p.etbisAfter}
          </p>
        </>
      )}

      {(s.BANK_ACCOUNT_NAME || s.BANK_IBAN) && (
        <>
          <h2>{p.bankTitle}</h2>
          <p>{p.bankNote}</p>
          <dl>
            {s.BANK_ACCOUNT_NAME && (
              <div>
                <dt>{t.checkout.accountHolder}</dt>
                <dd>{s.BANK_ACCOUNT_NAME}</dd>
              </div>
            )}
            {s.BANK_IBAN && (
              <div>
                <dt>IBAN</dt>
                <dd>{s.BANK_IBAN}</dd>
              </div>
            )}
          </dl>
        </>
      )}

      <h2>{p.related}</h2>
      <ul>
        <li>
          <Link href={href("/mesafeli-satis-sozlesmesi")}>{t.footer.distanceSales}</Link>
        </li>
        <li>
          <Link href={href("/iade-degisim")}>{t.footer.returns}</Link>
        </li>
        <li>
          <Link href={href("/kargo-teslimat")}>{t.footer.shipping}</Link>
        </li>
        <li>
          <Link href={href("/kvkk")}>{t.footer.kvkk}</Link>
        </li>
      </ul>
    </ContentPage>
  );
}
