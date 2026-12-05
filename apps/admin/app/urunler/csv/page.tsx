import type { Metadata } from "next";
import Link from "next/link";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { CsvUploader } from "../csv-uploader";

// ============================================================
//  CSV TOPLU URUN YUKLEME EKRANI (Madde 33)
//
//  GUvenlik: guardAdminPage + CsvUploader icindeki
//  requireAdmin her islemde. Formula injection backend'de
//  sanitizeCell ile engellenir (Madde 16.3).
// ============================================================

export const metadata: Metadata = { title: "CSV yükle" };

export default async function CsvPage() {
  await guardAdminPage();

  return (
    <AdminShell>
      <div className="stack" style={{ maxWidth: "56rem" }}>
        <div className="page-head">
          <div>
            <h1 className="page-title">Toplu ürün yükleme</h1>
            <p className="page-sub">
              CSV dosyasını yükleyin, hataları önizleyin, ardından onaylı
              satırları uygulayın. Hatalı satırlar atlanır.
            </p>
          </div>

          <Link href="/urunler" className="btn btn--ghost btn--sm">
            Geri
          </Link>
        </div>

        <CsvUploader />
      </div>
    </AdminShell>
  );
}
