import Link from "next/link";
import { getSession, getHomeCards, getHomeBackground, getActivePopup } from "@telif-eticaret/core";
import { SiteHeader } from "@/components/site-header";
import { PopupDialog } from "@/components/popup-dialog";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries/tr";

// Baslik layout'taki varsayilandan gelir ("(Telif)-ETicaret-Sitesi — Premium...").
// Burada yalnizca kanonik adres ve Open Graph tamamlaniyor.
export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    description: t.home.metaDescription,
    path: "/",
  });
}

// ============================================================
//  GIRIS KAPISI
//
//  Kartlar veritabanindan gelir. Yonetici panelden bir
//  koleksiyonu kapatinca kart "Yakinda" gorunur ve
//  TIKLANAMAZ hale gelir.
//
//  KESFET BUTONU YOK: kartin TAMAMI zaten bir baglanti.
//  Ayri bir buton, "asil tiklanacak yer burasi" yaniligi
//  yaratiyordu — musteri kartin baska bir yerine tikladiginda
//  isliyor olmasina ragmen calismiyor sanabiliyordu.
// ============================================================

const PREMIUM_SLUGS = new Set(["telif-eticaret"]);

export default async function HomePage() {
  const { locale, t, href } = await getI18n();

  const [session, cards, background, popup] = await Promise.all([
    getSession(),
    getHomeCards(locale),
    // Arka plan artik panelden yonetiliyor; koda gomulu degil.
    getHomeBackground(),
    getActivePopup(locale),
  ]);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      {/*
        ARKA PLAN

        Adres panelden geliyor (Vitrin -> Arka Plan).

        bg-cover + bg-center: gorsel oranini korur, ekrani
        kaplar, ortadan kirpar. Mobil dikey ekranda genis bir
        gorselin kenarlari kirpilir; onemli olan ortada durur.

        background-attachment KULLANILMIYOR: "fixed" degeri
        iOS Safari'de arka plani dondurur ve kaydirmada
        titremeye yol acar.
      */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url('${background}')` }}
        aria-hidden="true"
      />

      <div
        className="absolute inset-x-0 bottom-0 h-[70%] sm:h-[60%]"
        style={{
          background:
            "linear-gradient(to top, var(--color-ink) 20%, rgba(10,9,8,0.6) 60%, transparent)",
        }}
        aria-hidden="true"
      />

      <div className="arc arc--outer" aria-hidden="true" />
      <div className="arc arc--inner" aria-hidden="true" />

      <div
        className="smoke pointer-events-none absolute right-[10%] top-[6%] h-[30vh] w-[30vh] rounded-full blur-[80px]"
        style={{ background: "rgba(201,162,39,0.07)" }}
        aria-hidden="true"
      />

      <div className="relative z-10">
        <SiteHeader showWordmark={false} isAuthenticated={Boolean(session)} />
      </div>

      <section className="relative z-10 mx-auto my-4 flex min-h-40 w-[calc(100%-2rem)] max-w-6xl flex-1 items-center overflow-hidden rounded-2xl border border-white/10 sm:my-6">
        <picture className="absolute inset-0">
          <source media="(max-width: 639px)" srcSet="/vitrin-mobil.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/vitrin-genis.webp" alt="" className="h-full w-full object-cover object-right" fetchPriority="high" />
        </picture>
        <div className="relative w-full bg-gradient-to-r from-black/80 to-transparent px-5 py-8 sm:px-12">
          <h1 className="max-w-[14ch] text-2xl font-semibold text-white sm:text-4xl">(Telif)-ETicaret-Sitesi</h1>
        </div>
      </section>

      <section
        className="relative z-10 shrink-0 px-3 pb-4 sm:px-6 sm:pb-6 lg:px-10 lg:pb-8"
        aria-labelledby="koleksiyonlar-basligi"
      >
        <h2 id="koleksiyonlar-basligi" className="sr-only">
          {t.home.pagesHeading}
        </h2>

        <div className="mx-auto max-w-[1600px]">
          {cards.length === 0 ? (
            <p
              className="py-10 text-center text-sm"
              style={{ color: "var(--color-smoke)" }}
            >
              {t.home.pagesPreparing}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 lg:gap-4">
              {cards.map((card, index) => (
                <CategoryCard
                  key={card.id}
                  card={card}
                  href={card.href && href(card.href)}
                  t={t}
                  delay={120 + index * 70}
                  isLast={index === cards.length - 1}
                  isOdd={cards.length % 2 === 1}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {popup && <PopupDialog popup={popup} closeLabel={t.popup.close} />}
    </div>
  );
}

type HomeCard = Awaited<ReturnType<typeof getHomeCards>>[number];

function CategoryCard({
  card,
  href,
  t,
  delay,
  isLast,
  isOdd,
}: {
  card: HomeCard;
  /** Dile tasinmis adres; kapali kartta null. */
  href: string | null;
  t: Dictionary;
  delay: number;
  isLast: boolean;
  isOdd: boolean;
}) {
  const locked = href === null;

  const slug = href?.split("/").pop() ?? "";
  const premium =
    PREMIUM_SLUGS.has(slug) || PREMIUM_SLUGS.has(card.name.toLowerCase());

  const inner = (
    <>
      {card.imageUrl && (
        <div
          className="card__bg"
          style={{ backgroundImage: `url('${card.imageUrl}')` }}
          aria-hidden="true"
        />
      )}

      <div className="card__veil" aria-hidden="true" />

      <div className="relative flex-1" />

      <div className="relative">
        {/*
          BASLIK BUYUTULDU: onceki olcek kucuk kaliyordu.
          clamp() ile mobilde de okunur, genis ekranda da
          orantili buyuyor.
        */}
        <h3
          className="font-display"
          style={{
            fontSize: "clamp(1.125rem, 2.4vw, 2rem)",
            fontWeight: 400,
            letterSpacing: "0.1em",
            lineHeight: 1.1,
            color: premium ? "var(--color-gold-light)" : "var(--color-bone)",
          }}
        >
          {card.name}
        </h3>

        {card.comingSoon ? (
          <p
            className="eyebrow mt-2 sm:mt-3"
            style={{
              color: "rgba(201,162,39,0.55)",
              fontSize: "0.6875rem",
              letterSpacing: "0.22em",
            }}
          >
            {t.home.comingSoon}
          </p>
        ) : (
          card.description && (
            <p
              className="mt-1.5 leading-snug sm:mt-2.5"
              style={{
                color: "var(--color-smoke)",
                fontSize: "clamp(0.8125rem, 1.3vw, 1rem)",
              }}
            >
              {card.description}
            </p>
          )
        )}

        {/* KESFET BUTONU KALDIRILDI — kartin tamami zaten
            baglanti. Ayri buton "asil tiklanacak yer burasi"
            yaniligina yol aciyordu. */}
      </div>
    </>
  );

  const span = isLast && isOdd ? "col-span-2 sm:col-span-1" : "";
  const height =
    "min-h-[8.5rem] sm:min-h-[13rem] lg:min-h-[14.5rem] xl:min-h-[16rem]";
  const premiumClass = premium && !locked ? "card--premium" : "";

  if (locked) {
    return (
      <div
        className={`card card--locked rise ${span} ${height}`}
        style={{ animationDelay: `${delay}ms` }}
        aria-label={t.home.comingSoonAria(card.name)}
      >
        {inner}
      </div>
    );
  }

  return (
    <Link
      href={href!}
      className={`card card--linked rise ${span} ${height} ${premiumClass}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {inner}
    </Link>
  );
}