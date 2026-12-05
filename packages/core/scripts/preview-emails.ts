// ============================================================
//  E-POSTA ONIZLEME — npm run preview:emails -w @telif-eticaret/core
//
//  Tum musteri e-postalarini DORT DILDE HTML dosyasi olarak
//  uretir; tarayicida acip kontrol edilir. HICBIR E-POSTA
//  GONDERMEZ, veritabanina baglanmaz — yalnizca sablonlari
//  ornek verilerle cagirir.
//
//  Cikti: packages/core/.email-previews/ (git'e girmez).
//  Ornek veriler kasitli olarak XSS denemesi icerir
//  ("<script>"); onizlemede duz metin gorunmelidir.
// ============================================================

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { EmailMessage } from "../src/email/client";
import type { OrderEmailData } from "../src/order/emails";

// Sablon modulleri @telif-eticaret/db icerir ve yuklenirken DATABASE_URL
// ister. Sahte bir adres verilir: Prisma baglantiyi YALNIZCA ilk
// sorguda acar, bu betik hic sorgu calistirmaz. Gercek .env
// OKUNMAZ — onizleme hicbir ortama dokunamaz.
process.env.DATABASE_URL = "postgresql://preview:preview@127.0.0.1:1/preview";

async function main() {
  const {
    emailVerificationTemplate,
    accountExistsTemplate,
    passwordResetTemplate,
    passwordChangedTemplate,
    emailChangedAlertTemplate,
  } = await import("../src/email/templates");
  const { buildOrderStatusTemplate } = await import("../src/order/emails");
  const { abandonedCartTemplate, backInStockTemplate, lowBackupCodesTemplate } = await import(
    "../src/order/notifications"
  );

const LOCALES = ["tr", "en", "ru", "ar"] as const;
const OUT = path.resolve(__dirname, "../.email-previews");
const NAME = "Ayşe <script>alert(1)</script> Yılmaz";
const TO = "ornek@example.com";

const order: OrderEmailData = {
  orderNumber: "QX-7K2M9-P4TR8",
  customerName: NAME,
  email: TO,
  grandTotal: "4250.00",
  items: [
    { productName: "(Telif)-ETicaret-Sitesi Premium Nargile", variantName: "Altın / Büyük", quantity: 1, lineTotal: "3900.00" },
    { productName: "Marpuç <b>Deri</b>", variantName: "Siyah", quantity: 2, lineTotal: "350.00" },
  ],
  shippingCarrier: "Yurtiçi Kargo",
  trackingNumber: "1234567890",
  cancelReason: "Müşteri talebi",
};

type Entry = { file: string; msg: EmailMessage };

const entries: Entry[] = [];
for (const l of LOCALES) {
  const add = (name: string, msg: EmailMessage | null) => {
    if (msg) entries.push({ file: `${l}-${name}.html`, msg });
  };
  add("01-dogrulama", emailVerificationTemplate(TO, NAME, "ornek-token", l));
  add("02-eposta-degisikligi", emailVerificationTemplate(TO, NAME, "ornek-token", l, "change"));
  add("03-hesap-zaten-var", accountExistsTemplate(TO, NAME, l));
  add("04-sifre-sifirlama", passwordResetTemplate(TO, NAME, "ornek-token", l));
  add("05-sifre-degisti", passwordChangedTemplate(TO, NAME, l));
  add("06-eposta-degisti", emailChangedAlertTemplate(TO, NAME, "yeni.adres@example.com", l));
  for (const status of ["PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const) {
    add(`10-siparis-${status.toLowerCase()}`, buildOrderStatusTemplate(status, order, l));
  }
  add("20-sepet-hatirlatma", abandonedCartTemplate(TO, NAME, order.items.map((i) => ({ name: i.productName, variantName: i.variantName, quantity: i.quantity })), l));
  add("21-stoga-geldi", backInStockTemplate(TO, NAME, "(Telif)-ETicaret-Sitesi Premium Nargile", "telif-eticaret-premium", l));
  add("22-yedek-kod", lowBackupCodesTemplate(TO, NAME, 2, l));
}

mkdirSync(OUT, { recursive: true });

let problems = 0;
for (const { file, msg } of entries) {
  writeFileSync(path.join(OUT, file), msg.html, "utf8");
  // Otomatik kontroller: kacislanmamis script, "undefined", bos konu, CRLF.
  const issues: string[] = [];
  if (/<script>/i.test(msg.html)) issues.push("kacislanmamis <script>");
  if (/undefined|NaN/.test(msg.html + msg.text + msg.subject)) issues.push("undefined/NaN");
  if (!msg.subject.trim() || /[\r\n]/.test(msg.subject)) issues.push("konu gecersiz");
  if (!msg.text.trim()) issues.push("duz metin bos");
  if (issues.length) {
    problems++;
    console.log("SORUN", file, issues.join(", "));
  }
}

// Tek sayfada hepsine baglanti — tarayicida kolay gezinme.
const index = `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>E-posta onizleme</title>
<body style="font-family:system-ui;padding:24px"><h1>E-posta önizleme (${entries.length})</h1>
${LOCALES.map((l) => `<h2>${l.toUpperCase()}</h2><ul>${entries
  .filter((e) => e.file.startsWith(`${l}-`))
  .map((e) => `<li><a href="${e.file}">${e.file}</a> — ${e.msg.subject.replace(/</g, "&lt;")}</li>`)
  .join("")}</ul>`).join("")}</body></html>`;
writeFileSync(path.join(OUT, "index.html"), index, "utf8");

console.log(`${entries.length} e-posta uretildi, ${problems} sorun → ${path.join(OUT, "index.html")}`);
  if (problems) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
