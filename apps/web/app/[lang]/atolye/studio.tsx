"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import type {
  AtelierOption,
  AtelierPartType,
} from "@telif-eticaret/core";
import { addToCartAction } from "@/app/[lang]/sepet/actions";
import Link from "next/link";
import { useI18n } from "@/i18n/client";

// ============================================================
//  ATOLYE — NARGILENI TASARLA
//
//  Sol: parca secimi. Sag: sema.
//
//  Sepete ekleme, secilen parcalari AYRI KALEMLER olarak
//  ekler. Tek bir "paket urun" olusturulmuyor: her parcanin
//  kendi stogu, fiyati ve iade kosulu var. Paketlenseydi
//  bir parca tukendiginde tum tasarim satilamaz hale
//  gelirdi ve stok takibi bozulurdu.
// ============================================================

const PART_ORDER: AtelierPartType[] = ["SISE", "LULE", "MARPUC", "SER"];


type Selection = Partial<Record<AtelierPartType, AtelierOption>>;

export function AtolyeStudio({
  options,
}: {
  options: Record<AtelierPartType, AtelierOption[]>;
}) {
  const router = useRouter();
  const { t, href } = useI18n();
  const at = t.atelier;

  const [openPart, setOpenPart] = useState<AtelierPartType | null>("SISE");
  const [selected, setSelected] = useState<Selection>({});
  const [message, setMessage] = useState<
    { tone: "ok" | "err"; text: string } | null
  >(null);
  const [added, setAdded] = useState(false);
  const [pending, startTransition] = useTransition();

  const chosen = useMemo(
    () => PART_ORDER.filter((part) => selected[part]),
    [selected],
  );

  const total = useMemo(
    () =>
      chosen.reduce((sum, part) => sum + Number(selected[part]!.price), 0),
    [chosen, selected],
  );

  const complete = chosen.length === PART_ORDER.length;

  function pick(part: AtelierPartType, option: AtelierOption) {
    setMessage(null);
    setAdded(false);

    setSelected((current) => {
      // Ayni parcaya tekrar tiklamak secimi KALDIRIR.
      // Kullanici fikrini degistirebilmeli.
      if (current[part]?.id === option.id) {
        const next = { ...current };
        delete next[part];
        return next;
      }
      return { ...current, [part]: option };
    });

    // Secim yapilinca bir sonraki acik olmayan bolume gec.
    const nextPart = PART_ORDER.find((p) => p !== part && !selected[p]);
    if (nextPart) setOpenPart(nextPart);
  }

  function addToCart() {
    if (!complete) {
      setMessage({
        tone: "err",
        text: at.selectAll,
      });
      return;
    }

    setMessage(null);

    startTransition(async () => {
      /*
        Parcalar SIRAYLA ekleniyor, paralel degil.

        Paralel gonderilseydi ayni sepet kaydi uzerinde
        es zamanli yazma olusur ve son yazan digerlerini
        ezebilirdi (MADDE 20 — yaris kosulu).
      */
      for (const part of PART_ORDER) {
        const option = selected[part]!;

        if (!option.variantId) {
          setMessage({
            tone: "err",
            text: at.partUnavailable(option.name),
          });
          return;
        }

        const fd = new FormData();
        fd.set("variantId", option.variantId);
        fd.set("quantity", "1");

        const result = await addToCartAction({ status: "idle" }, fd);

        if (result.status === "error") {
          setMessage({ tone: "err", text: result.message });
          return;
        }
      }

      setAdded(true);
      setMessage({ tone: "ok", text: at.added });
      router.refresh();
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[21rem_1fr] lg:gap-8">
      {/* ==================================================
          SOL — PARCA SECIMI
          ================================================== */}
      <div className="flex flex-col gap-2.5">
        {PART_ORDER.map((part) => (
          <PartSection
            key={part}
            part={part}
            label={at.parts[part]}
            options={options[part]}
            open={openPart === part}
            selectedId={selected[part]?.id ?? null}
            onToggle={() =>
              setOpenPart((current) => (current === part ? null : part))
            }
            onPick={(option) => pick(part, option)}
          />
        ))}

        {/* ---- OZET ---- */}
        <div
          className="mt-1 rounded-sm border p-4"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <div className="flex items-baseline justify-between">
            <span className="text-xs" style={{ color: "var(--c-muted)" }}>
              {at.selectedCount(chosen.length)}
            </span>

            <span
              className="text-lg font-medium"
              style={{ color: "var(--c-ink)" }}
            >
              ₺{total.toFixed(2)}
            </span>
          </div>

          {message && (
            <p
              role="status"
              className="mt-3 rounded-[3px] px-3 py-2 text-xs leading-relaxed"
              style={{
                background:
                  message.tone === "ok"
                    ? "color-mix(in srgb, var(--c-accent) 12%, transparent)"
                    : "rgba(168,57,44,0.12)",
                color: message.tone === "ok" ? "var(--c-accent)" : "#c0503f",
              }}
            >
              {message.text}
            </p>
          )}

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={addToCart}
              disabled={pending || !complete}
              className="c-btn c-btn--solid w-full"
              style={
                pending || !complete
                  ? { opacity: 0.45, cursor: "not-allowed" }
                  : undefined
              }
            >
              {pending ? t.product.adding : t.product.addToCart}
            </button>

            {/*
              "Sepete git" yalnizca ekleme YAPILDIKTAN
              sonra gorunur. Once gosterilseydi kullanici
              tasarimini eklemeden sepete gidip kaybederdi.
            */}
            {added && (
              <Link href={href("/sepet")} className="c-btn c-btn--ghost w-full">
                {at.goToCart}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ==================================================
          SAG — SEMA
          ================================================== */}
      <Schematic selected={selected} />
    </div>
  );
}

// ============================================================
//  PARCA BOLUMU — acilir kapanir
// ============================================================

function PartSection({
  part,
  label,
  options,
  open,
  selectedId,
  onToggle,
  onPick,
}: {
  part: AtelierPartType;
  label: string;
  options: AtelierOption[];
  open: boolean;
  selectedId: string | null;
  onToggle: () => void;
  onPick: (option: AtelierOption) => void;
}) {
  const panelId = `atolye-${part}`;
  const { t } = useI18n();

  return (
    <section
      className="overflow-hidden rounded-sm border"
      style={{
        borderColor: selectedId
          ? "color-mix(in srgb, var(--c-accent) 40%, var(--c-line))"
          : "var(--c-line)",
        background: "var(--c-surface)",
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-3 border-0 bg-transparent px-4 py-3.5 text-start"
        style={{ cursor: "pointer" }}
      >
        <span className="flex items-center gap-2.5">
          <span
            className="text-sm uppercase tracking-[0.14em]"
            style={{ color: "var(--c-ink)" }}
          >
            {label}
          </span>

          {selectedId && (
            <span
              className="flex h-4 w-4 items-center justify-center rounded-full"
              style={{ background: "var(--c-accent)" }}
              aria-hidden="true"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--c-bg)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
          )}
        </span>

        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--c-muted)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 220ms ease",
          }}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          id={panelId}
          className="border-t px-4 pb-4 pt-4"
          style={{ borderColor: "var(--c-line)" }}
        >
          {options.length === 0 ? (
            <p className="py-4 text-center text-xs" style={{ color: "var(--c-muted)" }}>
              {t.atelier.noOptions}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {options.map((option) => (
                <OptionCard
                  key={option.id}
                  option={option}
                  selected={option.id === selectedId}
                  onPick={() => onPick(option)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ============================================================
//  PARCA KARTI
// ============================================================

function OptionCard({
  option,
  selected,
  onPick,
}: {
  option: AtelierOption;
  selected: boolean;
  onPick: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={!option.inStock}
      aria-pressed={selected}
      className="relative flex flex-col overflow-hidden rounded-[3px] border p-0 text-start"
      style={{
        borderColor: selected ? "var(--c-accent)" : "var(--c-line)",
        borderWidth: selected ? "2px" : "1px",
        background: "var(--c-bg)",
        opacity: option.inStock ? 1 : 0.4,
        cursor: option.inStock ? "pointer" : "not-allowed",
      }}
      title={option.inStock ? option.name : `${option.name} — ${t.cart.problemOutOfStock}`}
    >
      {selected && (
        <span
          className="absolute end-1 top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full"
          style={{ background: "var(--c-accent)" }}
          aria-hidden="true"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--c-bg)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
      )}

      {/*
        "relative" ZORUNLU: icerideki <Image fill /> mutlak
        konumlanir ve en yakin KONUMLANDIRILMIS atasina yaslanir.
        Bu span'de relative olmadan gorsel, karti saran butona
        (o relative) yaslaniyor ve asagidaki urun adinin uzerine
        tasiyordu.
      */}
      <span className="relative block aspect-square w-full">
        {option.imageUrl ? (
          <Image
            src={option.imageUrl}
            alt={option.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            loading="lazy"
            className="object-contain p-1.5"
          />
        ) : (
          <span
            className="flex h-full items-center justify-center text-[0.5625rem]"
            style={{ color: "var(--c-muted)" }}
          >
            {t.product.noImage}
          </span>
        )}
      </span>

      {/*
        Fiyat COK KUCUK ve alt kenarda.
        Burada asil is tasarim yapmak; fiyat gorunur olmali
        ama kararin onune gecmemeli. Toplam zaten ozet
        kutusunda net duruyor.
      */}
      <span
        className="block truncate px-1.5 pb-1 text-[0.5625rem]"
        style={{ color: "var(--c-muted)" }}
      >
        ₺{option.price}
      </span>
    </button>
  );
}

// ============================================================
//  SEMA — secilen parcalar ust uste biner
// ============================================================

function Schematic({ selected }: { selected: Selection }) {
  const { t } = useI18n();
  const hasAny = PART_ORDER.some((part) => selected[part]);

  return (
    <div
      className="relative flex min-h-104 flex-col rounded-sm border lg:min-h-136"
      style={{
        borderColor: "var(--c-line)",
        background: "var(--c-surface)",
      }}
    >
      <div className="relative flex-1 p-5">
        {/*
          Sema TABAN CIZIMI sabit — /atolye/schema/hookah-schema.png.
          Secilen parcalarin gorselleri bu cizimin UZERINE
          bindiriliyor; taban degismiyor, yalnizca katmanlar
          eklenip cikariliyor.

          z-index PART_ORDER sirasini takip eder: sise altta,
          sers ustte. Taban cizimi HER ZAMAN en altta (z-index 0),
          boylece secilmeyen parcalarda cizginin kendi hatti
          gorunur kalir.
        */}
        <div className="relative mx-auto h-full w-full max-w-[24rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image
            src="/atolye/schema/hookah-schema.webp"
            alt={t.atelier.schemaAlt}
            fill
            sizes="(max-width: 768px) 100vw, 24rem"
            priority
            className="absolute inset-0 h-full w-full object-contain"
            style={{ zIndex: 0 }}
          />

          {PART_ORDER.map((part, index) => {
            const option = selected[part];
            if (!option?.layerUrl) return null;

            return (
              // eslint-disable-next-line @next/next/no-img-element
              <Image
                key={part}
                src={option.layerUrl}
                alt=""
                fill
                sizes="(max-width: 768px) 100vw, 24rem"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-contain"
                style={{ zIndex: index + 1 }}
                aria-hidden="true"
              />
            );
          })}

          {!hasAny && (
            <div className="absolute inset-x-0 bottom-2 flex justify-center">
              <p
                className="max-w-[16rem] rounded-[3px] px-3 py-2 text-center text-xs leading-relaxed"
                style={{
                  color: "var(--c-muted)",
                  background: "color-mix(in srgb, var(--c-surface) 85%, transparent)",
                }}
              >
                {t.atelier.emptySchema}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Secilen parcalarin listesi */}
      {hasAny && (
        <div
          className="border-t px-5 py-3.5"
          style={{ borderColor: "var(--c-line)" }}
        >
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
            {PART_ORDER.map((part) => {
              const option = selected[part];
              if (!option) return null;

              return (
                <li key={part} className="text-xs">
                  <span
                    className="uppercase tracking-wider"
                    style={{ color: "var(--c-gold)", fontSize: "0.5625rem" }}
                  >
                    {t.atelier.parts[part]}
                  </span>
                  <span className="ms-2" style={{ color: "var(--c-ink)" }}>
                    {option.name}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}