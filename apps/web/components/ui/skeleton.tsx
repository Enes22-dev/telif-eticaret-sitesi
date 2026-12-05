// ============================================================
//  YUKLENIYOR ISKELETLERI
//
//  Iskelet, donen bir carka gore daha iyi: sayfanin
//  yapisini onceden gosterir, icerik gelince sicrama
//  olmaz ve bekleme suresi daha kisa hissedilir.
//
//  Hepsi aria-hidden: ekran okuyucu icin anlamsiz
//  gorsel dolgu. Yukleme durumu ayrica bildiriliyor.
// ============================================================

export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={`skeleton block ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

/** Urun karti iskeleti — katalog ve koleksiyon sayfalari. */
export function ProductCardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-sm border"
      style={{ borderColor: "var(--c-line)", background: "var(--c-surface)" }}
      aria-hidden="true"
    >
      <Skeleton className="aspect-square w-full" />

      <div className="flex flex-col gap-3 p-3 sm:p-4">
        <Skeleton className="h-3.5 w-4/5 rounded-xs" />
        <Skeleton className="h-3.5 w-2/5 rounded-xs" />

        <div className="mt-1 flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-20 rounded-xs" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5"
      role="status"
      aria-label="Ürünler yükleniyor"
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Siparis karti iskeleti — hesabim bolumu. */
export function OrderCardSkeleton() {
  return (
    <div className="a-card" aria-hidden="true">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32 rounded-xs" />
          <Skeleton className="h-3 w-24 rounded-xs" />
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <Skeleton className="h-3.5 w-3/4 rounded-xs" />
        <Skeleton className="h-3.5 w-1/2 rounded-xs" />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-20 rounded-xs" />
        <Skeleton className="h-9 w-20 rounded-xs" />
      </div>
    </div>
  );
}

export function OrderListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="flex flex-col gap-3"
      role="status"
      aria-label="Siparişler yükleniyor"
    >
      {Array.from({ length: count }).map((_, i) => (
        <OrderCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Urun detay iskeleti. */
export function ProductDetailSkeleton() {
  return (
    <div
      className="grid gap-8 lg:grid-cols-2 lg:gap-14"
      role="status"
      aria-label="Ürün yükleniyor"
    >
      <div className="flex flex-col gap-3">
        <Skeleton className="aspect-square w-full rounded-sm" />
        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-16 rounded-xs sm:h-20 sm:w-20" />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <Skeleton className="h-3 w-24 rounded-xs" />
        <Skeleton className="h-8 w-3/4 rounded-xs" />
        <Skeleton className="h-4 w-full rounded-xs" />
        <Skeleton className="h-10 w-40 rounded-xs" />

        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-xs" />
          <Skeleton className="h-10 w-24 rounded-xs" />
        </div>

        <Skeleton className="h-12 w-full rounded-xs" />
      </div>
    </div>
  );
}

/** Genel metin blogu iskeleti. */
export function TextSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2.5" aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className="h-3.5 rounded-xs"
          // Son satir kisa: gercek metin gibi gorunsun.
          style={{ width: i === lines - 1 ? "60%" : "100%" }}
        />
      ))}
    </div>
  );
}