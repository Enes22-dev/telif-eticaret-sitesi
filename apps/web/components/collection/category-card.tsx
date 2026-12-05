import Link from "next/link";
import Image from "next/image";
import { categoryHref, type PageCategory } from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";

// ============================================================
//  KATEGORI KARTI — dokuman 6 / 7
//
//  Sayfanin "Kategorilerimiz" bolumunde kullanilir. Tiklaninca
//  o kategorinin urun magazasina gider.
//
//  Kart SUNUCU BILESENI: icinde durum yok, yalnizca bir
//  baglanti. Client bileseni yapmak, her kategori icin
//  gereksiz JavaScript indirtirdi.
//
//  KARTIN TAMAMI BAGLANTI — ayri bir "Keşfet" butonu yok.
//  Ana sayfada bu ders alinmisti: ayri buton, "asil tiklanacak
//  yer burasi" yaniligi yaratiyor ve musteri kartin baska bir
//  yerine tiklayip calismadigini saniyordu.
// ============================================================

export async function CategoryCard({
  pageSlug,
  category,
}: {
  pageSlug: string;
  category: PageCategory;
}) {
  const { t, href, intl } = await getI18n();

  return (
    <Link
      href={href(categoryHref(pageSlug, category.slug))}
      className="cat-card"
      aria-label={`${category.name} — ${t.common.productCount(category.productCount)}`}
    >
      {/*
        "relative" ZORUNLU: icerideki <Image fill /> mutlak
        konumlanir ve en yakin konumlandirilmis atasina yaslanir.
        Bu kutuda olmasaydi gorsel sayfaya tasardi.
      */}
      <span className="cat-card__media">
        {category.imageUrl ? (
          <Image
            src={category.imageUrl}
            alt=""
            fill
            // Kart yaklasik 200px; mobilde iki sutun oldugu icin
            // daha genis bir dilim isteniyor.
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 200px"
            loading="lazy"
            className="cat-card__img"
          />
        ) : (
          <span className="cat-card__empty" aria-hidden="true">
            {/* Gorseli olmayan kategori de tiklanabilir kalmali;
                bos bir kutu yerine bas harfi gosteriyoruz. */}
            {category.name.slice(0, 1).toLocaleUpperCase(intl)}
          </span>
        )}
      </span>

      <span className="cat-card__body">
        <span className="cat-card__name">{category.name}</span>
        <span className="cat-card__count">{t.common.productCount(category.productCount)}</span>
      </span>
    </Link>
  );
}
