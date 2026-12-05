import type { Metadata } from "next";
import Link from "next/link";
import { listCoupons } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { CouponForm } from "./coupon-form";

// ============================================================
//  KUPONLAR — LISTE + FORM (Madde 35)
//
//  GUvenlik: guardAdminPage + listCoupons(requireAdmin).
//  Kupon brute-force korumasi ODEME tarafinda (Madde 15.4);
//  burada yalnizca yonetim.
// ============================================================

export const metadata: Metadata = { title: "Kuponlar" };

type SearchParams = Promise<{ q?: string; sayfa?: string }>;

export default async function CouponsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await guardAdminPage();
  const sp = await searchParams;
  const query = sp.q?.toString().slice(0, 50);
  const page = Math.max(1, Number(sp.sayfa) || 1);

  const result = await listCoupons({ query, page });
  const { coupons, total, pageCount } = result;

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
              Kuponlar
            </h1>
            <p className="hint">{total} kupon</p>
          </div>
          <form method="get" className="flex items-end gap-2">
            <div className="field">
              <input name="q" className="input" defaultValue={query ?? ""} placeholder="Kod ara" />
            </div>
            <button type="submit" className="btn btn--ghost btn--sm">
              Ara
            </button>
          </form>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* TABLO */}
          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Kuponlar</h2>
            </div>
            <div className="panel-body">
              {coupons.length === 0 ? (
                <p className="empty">Kupon bulunamadı.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Kod</th>
                        <th>Tip</th>
                        <th className="num">Kullanım</th>
                        <th>Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coupons.map((c) => (
                        <tr key={c.id}>
                          <td className="mono">{c.code}</td>
                          <td>
                            {c.discountType === "PERCENTAGE"
                              ? `%${c.discountValue}${c.maxDiscount ? ` (max ₺${c.maxDiscount})` : ""}`
                              : `₺${c.discountValue}`}
                          </td>
                          <td className="num mono">
                            {c.usageCount}
                            {c.usageLimit ? `/${c.usageLimit}` : ""}
                          </td>
                          <td>
                            <span className={`badge ${c.isActive ? "badge--ok" : "badge--muted"}`}>
                              {c.isActive ? "Aktif" : "Pasif"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* FORM */}
          <CouponForm />
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => {
              const params = new URLSearchParams();
              if (query) params.set("q", query);
              params.set("sayfa", String(n));
              return (
                <Link
                  key={n}
                  href={`/kuponlar?${params.toString()}`}
                  className="btn btn--sm"
                  style={{
                    background: n === page ? "var(--color-gold)" : "transparent",
                    color: n === page ? "var(--color-on-gold)" : "var(--color-dim)",
                    borderColor: n === page ? "var(--color-gold)" : "var(--color-line)",
                  }}
                >
                  {n}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

