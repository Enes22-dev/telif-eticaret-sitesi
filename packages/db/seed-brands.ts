/**
 * Marka seed — (Telif)-ETicaret-Sitesi / demo-sade / demo-klasik / demo-modern
 *
 * Idempotent: upsert (slug unique). Tekrar çalıştırınca
 * çakışmaz, sadece eksik olanları ekler / günceller.
 *
 * Çalıştırma:
 *   npx tsx packages/db/seed-brands.ts
 * veya
 *   npm run seed:brands
 *
 * GUvenlik notu: Bu script YALNIZCA geliştirme/VDS ilk kurulumda
 * çalıştırılır. Marka verisi public ürün formunda görünür; logoUrl
 * opsiyoneldir, boş bırakılabilir.
 */

import { prisma } from "./src/index";

// .env'den gelen DATABASE_URL'de baş/sondaki tırnak olabilir
// (Supabase bazen "..." şeklinde verir). Temizleyelim.
if (process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.DATABASE_URL.trim().replace(/^["']|["']$/g, "");
}

const BRANDS: { slug: string; name: string; logoUrl?: string }[] = [
  { slug: "telif-eticaret", name: "(Telif)-ETicaret-Sitesi" },
  { slug: "demo-sade", name: "demo-sade" },
  { slug: "demo-klasik", name: "demo-klasik" },
  { slug: "demo-modern", name: "demo-modern" },
];

async function main() {
  console.log("Marka seed başlıyor...");

  for (const b of BRANDS) {
    await prisma.brand.upsert({
      where: { slug: b.slug },
      create: { slug: b.slug, name: b.name, logoUrl: b.logoUrl ?? null, isActive: true },
      update: { name: b.name, isActive: true },
    });
    console.log(`  ✓ ${b.name} (${b.slug})`);
  }

  const count = await prisma.brand.count();
  console.log(`Toplam marka: ${count}`);
  console.log("Marka seed tamamlandı.");
}

main()
  .catch((e) => {
    console.error("Marka seed hatası:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
