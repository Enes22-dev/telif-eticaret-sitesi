import { prisma } from "@telif-eticaret/db";

// ============================================================
//  MUSTERI TARAFINDA GORUNEN AYARLAR
//
//  ALLOWLIST kullaniliyor. Ileride eklenecek bir ayar
//  (ornegin bir API anahtari) kazara disari sizmasin diye
//  hangi anahtarlarin okunabilecegi ACIKCA yazili.
//
//  Bu bilgiler zaten sitede yayinlanir: satici bilgileri,
//  IBAN, kargo ucreti. Oturum GEREKTIRMEZ.
// ============================================================

const PUBLIC_KEYS = [
  "SHIPPING_FEE",
  "FREE_SHIPPING_THRESHOLD",
  "BANK_IBAN",
  "BANK_ACCOUNT_NAME",
  "COMPANY_TITLE",
  "COMPANY_ADDRESS",
  "COMPANY_TAX_OFFICE",
  "COMPANY_TAX_NUMBER",
  "COMPANY_MERSIS",
  "COMPANY_PHONE",
  "COMPANY_EMAIL",
  "COMPANY_WHATSAPP",
  "COMPANY_INSTAGRAM",
  "COMPANY_FACEBOOK",
  "ETBIS_URL",
  "SHIPPING_DURATION",
  "RETURN_PERIOD_DAYS",
] as const;

export async function getPublicSettings(): Promise<Record<string, string>> {
  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: [...PUBLIC_KEYS] } },
    select: { key: true, value: true },
  });

  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
}