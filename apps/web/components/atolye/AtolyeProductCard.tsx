"use client";

import Image from "next/image";

type AtelierProduct = {
  name: string;
  image?: string | null;
};

type Props = {
  product: AtelierProduct;
  isSelected: boolean;
  onSelect: (p: AtelierProduct) => void;
};

export function AtolyeProductCard({ product, isSelected, onSelect }: Props) {
  const selectedStyle: React.CSSProperties = isSelected
    ? {
        border: "1.5px solid var(--atelier-gold)",
        boxShadow: "0 0 0 1px rgba(184,149,74,0.10)",
      }
    : {};

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={() => onSelect(product)}
      className="atolye-product-card relative flex h-24 w-full cursor-pointer flex-col items-center justify-center rounded-xl bg-(--atelier-bg) p-2 text-center outline-none transition-all duration-200 hover:-translate-y-0.5"
      style={selectedStyle}
    >
      <div className="flex h-10 w-10 items-center justify-center text-(--atelier-gold)/60">
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <Image
            src={product.image}
            alt={product.name}
            width={32}
            height={32}
            loading="lazy"
            className="h-8 w-8 object-contain"
          />
        ) : (
          <span className="text-xs">img</span>
        )}
      </div>
      <span className="mt-1 text-xs text-(--atelier-text)">{product.name}</span>
      {isSelected && (
        <span
          className="absolute top-1 end-1 flex h-4 w-4 items-center justify-center rounded-full"
          style={{ background: "rgba(184,149,74,0.15)" }}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-(--atelier-gold)">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      )}
    </button>
  );
}
