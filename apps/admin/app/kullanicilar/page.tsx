import type { Metadata } from "next";
import Link from "next/link";
import type { Role } from "@telif-eticaret/db";
import { listUsers } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { UserActions } from "./user-actions";

// ============================================================
//  KULLANICILAR — LISTE (Madde 36)
//
//  GUvenlik (Madde 2):
//   - listUsers: requireAdmin; passwordHash/2FA secret SECILMIYOR
//     (Madde 25 — DTO). Sadece yonetim icin gerekli alanlar.
//   - Rol/sifre gizli alanlar arayuze SIZMAZ.
//   - IDOR yok: admin tum kullanicilari gorur.
// ============================================================

export const metadata: Metadata = { title: "Kullanıcılar" };

const ROLE_LABEL: Record<string, string> = {
  // Prisma Role enum'u USER'dir, CUSTOMER degil (bkz.
  // packages/db/prisma/schema.prisma). Anahtar yanlisken
  // musteri rolu burada HICBIR ZAMAN eslesmiyor, tabloda
  // rozet yerine ham "USER" degeri gorunuyordu.
  USER: "Müşteri",
  ADMIN: "Admin",
  SUPER_ADMIN: "Süper admin",
};

type SearchParams = Promise<{ q?: string; sayfa?: string }>;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  // guardAdminPage hem oturum+rol dogrular hem de mevcut
  // admini (roller atama yetkisi icin) dondurur.
  const session = await guardAdminPage();
  const sp = await searchParams;
  const query = sp.q?.toString().slice(0, 100);
  const page = Math.max(1, Number(sp.sayfa) || 1);

  const result = await listUsers({ query, page });
  const { users, total, pageCount } = result;

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
              Kullanıcılar
            </h1>
            <p className="hint">{total} kullanıcı</p>
          </div>
          <form method="get" className="flex items-end gap-2">
            <div className="field">
              <input name="q" className="input" defaultValue={query ?? ""} placeholder="E-posta, ad veya telefon" />
            </div>
            <button type="submit" className="btn btn--ghost btn--sm">
              Ara
            </button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Kullanıcı listesi</h2>
          </div>
          <div className="panel-body">
            {users.length === 0 ? (
              <p className="empty">Kullanıcı bulunamadı.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>E-posta</th>
                      <th>Ad</th>
                      <th>Rol</th>
                      <th>Durum</th>
                      <th>2FA</th>
                      <th>Kayıt</th>
                      <th aria-label="İşlemler" />
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="mono">{u.email}</td>
                        <td>{u.fullName}</td>
                        <td>
                          <span className="badge badge--muted">{ROLE_LABEL[u.role] ?? u.role}</span>
                        </td>
                        <td>
                          {u.isSuspended ? (
                            <span className="badge badge--danger">Askıda</span>
                          ) : (
                            <span className="badge badge--ok">Aktif</span>
                          )}
                          {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                            <span className="badge badge--warn" style={{ marginLeft: "0.25rem" }}>
                              Kilitli
                            </span>
                          )}
                        </td>
                        <td>
                          {u.twoFactorEnabled ? (
                            <span className="badge badge--info">Var</span>
                          ) : (
                            <span style={{ color: "var(--color-faint)" }}>—</span>
                          )}
                        </td>
                        <td style={{ color: "var(--color-dim)" }}>
                          {new Date(u.createdAt).toLocaleDateString("tr-TR")}
                        </td>
                        <td>
                          <UserActions
                            user={{
                              id: u.id,
                              email: u.email,
                              fullName: u.fullName,
                              role: u.role,
                              isSuspended: u.isSuspended,
                              twoFactorEnabled: u.twoFactorEnabled,
                            }}
                            currentRole={session.user.role}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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
                  href={`/kullanicilar?${params.toString()}`}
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
