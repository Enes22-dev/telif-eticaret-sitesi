"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";

// ============================================================
//  HERO KAYDIRICI
//
//  Otomatik gecis var ama:
//    - fare uzerine gelince DURUR
//    - klavye odaklaninca DURUR
//    - prefers-reduced-motion aciksa HIC BASLAMAZ
//
//  Kullanicinin okudugu bir seyin altindan kaymasi kotu bir
//  deneyimdir; otomatik gecis her zaman durdurulabilir olmali.
// ============================================================

export type HeroSlide = {
  title: string;
  tagline?: string;
  description?: string;
  image?: string | null;
  ctaLabel?: string;
  ctaHref?: string;
};

const INTERVAL_MS = 5000;

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const { t, href } = useI18n();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const count = slides.length;
  const multi = count > 1;

  const go = useCallback(
    (next: number) => setIndex(((next % count) + count) % count),
    [count],
  );

  useEffect(() => {
    if (!multi || paused) return;

    // Hareket hassasiyeti olan kullanicilar icin otomatik
    // gecis HIC baslamaz.
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    timer.current = setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, INTERVAL_MS);

    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [multi, paused, count]);

  return (
    <section
      className="c-hero h-[62vw] max-h-140 min-h-75 sm:h-[46vw]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label={t.carousel.label}
    >
      {slides.map((slide, i) => (
        <div
          key={i}
          className="c-hero__slide"
          data-active={i === index}
          aria-hidden={i !== index}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} / ${count}`}
        >
          {/* Arka plan gorseli */}
          {slide.image && (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url('${slide.image}')` }}
              aria-hidden="true"
            />
          )}

          {/* Metnin okunabilmesi icin soldan karartma.
              Gorselin sag tarafi acik kalir. */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, color-mix(in srgb, var(--c-hero) 92%, transparent) 0%, color-mix(in srgb, var(--c-hero) 62%, transparent) 45%, transparent 78%)",
            }}
            aria-hidden="true"
          />

          <div className="relative flex h-full items-center px-6 sm:px-12 lg:px-16">
            <div className="max-w-104">
              <h1
                className="font-display"
                style={{
                  fontSize: "clamp(2rem, 5.2vw, 3.75rem)",
                  fontWeight: 400,
                  letterSpacing: "0.16em",
                  lineHeight: 1.05,
                  color: "var(--c-ink)",
                }}
              >
                {slide.title}
              </h1>

              {slide.tagline && (
                <p
                  className="font-display mt-3"
                  style={{
                    fontSize: "clamp(1rem, 2.1vw, 1.5rem)",
                    fontWeight: 400,
                    color: "var(--c-gold)",
                  }}
                >
                  {slide.tagline}
                </p>
              )}

              {slide.description && (
                <p
                  className="mt-4 max-w-[20rem] text-sm leading-relaxed sm:text-base"
                  style={{ color: "var(--c-muted)" }}
                >
                  {slide.description}
                </p>
              )}

              {slide.ctaHref && slide.ctaLabel && (
                <Link
                  href={href(slide.ctaHref)}
                  className="c-btn c-btn--solid mt-7"
                  // Gorunmeyen slayttaki baglanti klavye
                  // sirasina GIRMEMELI.
                  tabIndex={i === index ? undefined : -1}
                >
                  {slide.ctaLabel}
                  <span aria-hidden="true" className="dir-arrow">→</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      ))}

      {multi && (
        <>
          <button
            type="button"
            className="c-hero__arrow start-3 sm:start-5"
            onClick={() => go(index - 1)}
            aria-label={t.carousel.previous}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="dir-arrow">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <button
            type="button"
            className="c-hero__arrow end-3 sm:end-5"
            onClick={() => go(index + 1)}
            aria-label={t.carousel.next}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="dir-arrow">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          <div className="absolute inset-x-0 bottom-5 z-10 flex items-center justify-center gap-2">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                className="c-hero__dot"
                aria-current={i === index}
                aria-label={t.carousel.goTo(i + 1)}
                onClick={() => go(i)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}