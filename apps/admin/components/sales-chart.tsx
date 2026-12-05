"use client";

import { useMemo, useState } from "react";

// ============================================================
//  SATIS GRAFIGI
//
//  Hazir grafik kutuphanesi KULLANILMIYOR: 14 cubuk icin
//  200 KB'lik bir bagimlilik eklemek mantiksiz. Saf CSS
//  ve SVG ile ayni is yapiliyor (MADDE 14.1).
//
//  Fare uzerine gelince degerler gorunuyor; dokunmatik
//  cihazlarda dokunma ayni isi yapar.
// ============================================================

type Point = {
  date: string;
  orders: number;
  revenue: string;
};

export function SalesChart({ series }: { series: Point[] }) {
  const [active, setActive] = useState<number | null>(null);

  const max = useMemo(
    () => Math.max(...series.map((p) => Number(p.revenue)), 1),
    [series],
  );

  const total = useMemo(
    () => series.reduce((sum, p) => sum + Number(p.revenue), 0),
    [series],
  );

  const orderTotal = useMemo(
    () => series.reduce((sum, p) => sum + p.orders, 0),
    [series],
  );

  if (series.every((p) => p.orders === 0)) {
    return <p className="empty">Bu dönemde satış kaydı yok.</p>;
  }

  const shown = active !== null ? series[active] : null;

  return (
    <div>
      {/* Ust: toplam veya secili gun */}
      <div className="mb-4 flex items-baseline gap-3">
        <span
          className="text-lg"
          style={{
            color: "var(--color-text)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          ₺{shown ? shown.revenue : total.toFixed(2)}
        </span>

        <span className="text-[0.6875rem]" style={{ color: "var(--color-dim)" }}>
          {shown
            ? `${formatDate(shown.date)} · ${shown.orders} sipariş`
            : `${orderTotal} sipariş · 14 gün`}
        </span>
      </div>

      {/* Cubuklar */}
      <div
        className="flex h-32 items-end gap-1"
        role="img"
        aria-label={`Son 14 gün satış grafiği. Toplam ${orderTotal} sipariş, ${total.toFixed(2)} lira.`}
      >
        {series.map((point, i) => {
          const value = Number(point.revenue);
          // Sifir bile olsa 2px gorunur: gunun varligi
          // grafikte kaybolmasin.
          const height = value === 0 ? 2 : Math.max(4, (value / max) * 100);

          return (
            <button
              key={point.date}
              type="button"
              className="group relative flex-1"
              style={{ height: "100%" }}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${formatDate(point.date)}: ${point.orders} sipariş, ${point.revenue} lira`}
            >
              <span
                className="absolute bottom-0 left-0 right-0 rounded-t-xs transition-colors"
                style={{
                  height: `${height}%`,
                  background:
                    active === i
                      ? "var(--color-gold)"
                      : "color-mix(in srgb, var(--color-gold) 35%, transparent)",
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Tarih ekseni — yalnizca ilk ve son */}
      <div className="mt-2 flex justify-between">
        <span className="text-[0.625rem]" style={{ color: "var(--color-faint)" }}>
          {formatDate(series[0].date)}
        </span>
        <span className="text-[0.625rem]" style={{ color: "var(--color-faint)" }}>
          {formatDate(series[series.length - 1].date)}
        </span>
      </div>
    </div>
  );
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
  });
}