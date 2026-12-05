import type { Metadata } from "next";
import Link from "next/link";
import type { SecurityEventType } from "@telif-eticaret/db";
import { listAuditLogs, listSecurityEvents } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";

// ============================================================
//  LOGLAR — 2 SEKME (Madde 37 / Madde 5)
//   Audit Log | Guvenlik Olaylari
//
//  GUvenlik (Madde 5 / Madde 10):
//   - Yalnizca OKUMA. Silme/düzenleme action'i YOK (append-only
//     + DB trigger engeller).
//   - requireAdmin her listelemede.
//   - Filtre degerleri zod ile dogrulanir (from/to date,
//     entityId≤40, action≤60).
//   - Eski→yeni deger KARŞILAŞTIRMASI (Madde 37) arayuzde
//     gosterilir; secret/hash icermez (backend secmez).
// ============================================================

export const metadata: Metadata = { title: "Loglar" };

type Tab = "audit" | "guvenlik";

type SP = Promise<{
  tab?: string;
  sayfa?: string;
  action?: string;
  from?: string;
  to?: string;
  type?: SecurityEventType;
}>;

export default async function LogsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const tab: Tab = sp.tab === "guvenlik" ? "guvenlik" : "audit";
  const page = Math.max(1, Number(sp.sayfa) || 1);

  if (tab === "audit") {
    const result = await listAuditLogs({
      page,
      action: sp.action,
      from: sp.from ? new Date(sp.from) : undefined,
      to: sp.to ? new Date(sp.to) : undefined,
    });
    return (
      <Shell tab={tab}>
        <FilterBar
          action={sp.action}
          from={sp.from}
          to={sp.to}
          extraInputs={
            <>
              <div className="field">
                <label className="label" htmlFor="action">
                  İşlem
                </label>
                <input id="action" name="action" className="input" defaultValue={sp.action ?? ""} placeholder="örn. PRODUCT_UPDATED" />
              </div>
            </>
          }
        />
        <LogPanel title="Denetim kayıtları">
          {result.logs.length === 0 ? (
            <p className="empty">Kayıt yok.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Yönetici</th>
                    <th>İşlem</th>
                    <th>Kayıt</th>
                    <th>Değişim</th>
                  </tr>
                </thead>
                <tbody>
                  {result.logs.map((l) => (
                    <tr key={l.id}>
                      <td className="mono text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
                        {new Date(l.createdAt).toLocaleString("tr-TR")}
                      </td>
                      <td style={{ color: "var(--color-dim)" }}>{l.actor?.fullName ?? "—"}</td>
                      <td>
                        <span className="badge badge--info">{l.action}</span>
                      </td>
                      <td style={{ color: "var(--color-dim)" }}>
                        {l.entityType}
                        {l.entityId && <span className="block text-[0.6875rem] mono">{l.entityId}</span>}
                      </td>
                      <td>
                        <Diff oldVal={l.oldValue} newVal={l.newValue} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </LogPanel>
        <Pager page={page} pageCount={result.pageCount} tab={tab} extra={{ action: sp.action, from: sp.from, to: sp.to }} />
      </Shell>
    );
  }

  // GUVENLIK
  const result = await listSecurityEvents({
    page,
    type: sp.type,
    from: sp.from ? new Date(sp.from) : undefined,
    to: sp.to ? new Date(sp.to) : undefined,
  });
  return (
    <Shell tab={tab}>
      <FilterBar
        from={sp.from}
        to={sp.to}
        type={sp.type}
        extraInputs={
          <div className="field">
            <label className="label" htmlFor="type">
              Olay türü
            </label>
            <input id="type" name="type" className="input" defaultValue={sp.type ?? ""} placeholder="örn. FAILED_LOGIN" />
          </div>
        }
      />
      <LogPanel title="Güvenlik olayları">
        {result.events.length === 0 ? (
          <p className="empty">Kayıt yok.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Tür</th>
                  <th>Kullanıcı</th>
                  <th>IP</th>
                  <th>Ayrıntı</th>
                </tr>
              </thead>
              <tbody>
                {result.events.map((e) => (
                  <tr key={e.id}>
                    <td className="mono text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
                      {new Date(e.createdAt).toLocaleString("tr-TR")}
                    </td>
                    <td>
                      <span className="badge badge--warn">{e.type}</span>
                    </td>
                    <td style={{ color: "var(--color-dim)" }}>{e.user?.email ?? "—"}</td>
                    <td className="mono">{e.ipAddress ?? "—"}</td>
                    <td style={{ color: "var(--color-dim)", fontSize: "0.75rem" }}>{String(e.detail ?? "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LogPanel>
      <Pager page={page} pageCount={result.pageCount} tab={tab} extra={{ type: sp.type, from: sp.from, to: sp.to }} />
    </Shell>
  );
}

function Shell({ tab, children }: { tab: Tab; children: React.ReactNode }) {
  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
            Kayıtlar
          </h1>
          <div className="flex gap-1">
            <TabLink href="/loglar?tab=audit" active={tab === "audit"}>
              Denetim
            </TabLink>
            <TabLink href="/loglar?tab=guvenlik" active={tab === "guvenlik"}>
              Güvenlik
            </TabLink>
          </div>
        </div>
        {children}
      </div>
    </AdminShell>
  );
}

function FilterBar({
  action,
  from,
  to,
  type,
  extraInputs,
}: {
  action?: string;
  from?: string;
  to?: string;
  type?: string;
  extraInputs?: React.ReactNode;
}) {
  return (
    <form method="get" className="panel p-3">
      <div className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="tab" value={type !== undefined ? "guvenlik" : "audit"} />
        {extraInputs}
        <div className="field">
          <label className="label" htmlFor="from">
            Başlangıç
          </label>
          <input id="from" name="from" type="date" className="input" defaultValue={from ?? ""} />
        </div>
        <div className="field">
          <label className="label" htmlFor="to">
            Bitiş
          </label>
          <input id="to" name="to" type="date" className="input" defaultValue={to ?? ""} />
        </div>
        <button type="submit" className="btn btn--ghost btn--sm">
          Filtrele
        </button>
      </div>
    </form>
  );
}

function LogPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{title}</h2>
      </div>
      <div className="panel-body">{children}</div>
    </div>
  );
}

function Diff({ oldVal, newVal }: { oldVal: unknown; newVal: unknown }) {
  if (!oldVal && !newVal) return <span style={{ color: "var(--color-faint)" }}>—</span>;
  const o = JSON.stringify(oldVal ?? {});
  const n = JSON.stringify(newVal ?? {});
  return (
    <span className="text-[0.6875rem]" style={{ color: "var(--color-dim)" }}>
      <span style={{ color: "var(--color-danger)" }}>{o}</span>
      {oldVal && newVal ? " → " : null}
      <span style={{ color: "var(--color-ok)" }}>{n}</span>
    </span>
  );
}

function Pager({
  page,
  pageCount,
  tab,
  extra,
}: {
  page: number;
  pageCount: number;
  tab: Tab;
  extra: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => {
        const params = new URLSearchParams({ tab, sayfa: String(n) });
        Object.entries(extra).forEach(([k, v]) => {
          if (v) params.set(k, v);
        });
        return (
          <Link
            key={n}
            href={`/loglar?${params.toString()}`}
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
  );
}

function TabLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="btn btn--sm"
      style={{
        background: active ? "var(--color-gold)" : "transparent",
        color: active ? "var(--color-on-gold)" : "var(--color-dim)",
        borderColor: active ? "var(--color-gold)" : "var(--color-line)",
      }}
    >
      {children}
    </Link>
  );
}

