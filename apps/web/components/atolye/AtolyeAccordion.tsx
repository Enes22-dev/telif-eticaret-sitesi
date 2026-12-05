"use client";

type Props = {
  title: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
};

export function AtolyeAccordion({ title, icon, isOpen, onToggle, children }: Props) {
  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="atolye-accordion-header flex w-full items-center gap-3 px-1 text-start outline-none"
      >
        <span className="flex h-5 w-5 items-center justify-center text-(--atelier-gold)">
          {icon}
        </span>
        <span className="text-sm font-medium tracking-wider text-(--atelier-text)">
          {title}
        </span>
        <svg
          className="ml-auto h-4 w-4 text-(--atelier-muted)"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0)", transition: "transform 300ms ease-out" }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      <div
        className="atolye-accordion-content overflow-hidden transition-all duration-300 ease-out"
        style={{ maxHeight: isOpen ? "520px" : "0", opacity: isOpen ? 1 : 0 }}
      >
        {children}
      </div>
    </div>
  );
}
