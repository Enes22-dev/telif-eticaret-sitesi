import { prisma } from "@telif-eticaret/db";

// ============================================================
//  GORUNUM AYARLARI
//
//  Sitenin koda gomulmemesi gereken gorsel tercihleri.
//  Su an tek ayar var: giris ekraninin arka plani.
//
//  NEDEN SiteSetting
//
//  Arka plan adresi daha once app/page.tsx icinde SABITTI
//  ("/background/background.webp"). Degistirmek icin kod
//  duzenleyip yeniden derlemek ve deploy etmek gerekiyordu.
//  Yonetici bunu panelden yapabilmeli.
//
//  Collection tablosuna eklenmedi: arka plan bir koleksiyona
//  degil, SITENIN KENDISINE ait. SiteSetting tam olarak bunun
//  icin var (anahtar/deger).
// ============================================================

/** Yonetici bir sey secmediginde kullanilan gorsel. */
export const DEFAULT_HOME_BACKGROUND = "/background/background.webp";

export const HOME_BACKGROUND_KEY = "HOME_BACKGROUND_URL";

/**
 * Giris ekraninin arka plan adresi.
 *
 * Ayar yoksa veya bossa varsayilana duser — sayfa hicbir
 * kosulda arka plansiz (siyah) acilmaz.
 *
 * Bu bir OKUMA fonksiyonu; oturum gerektirmez, musteri
 * tarafindan cagrilir.
 */
export async function getHomeBackground(): Promise<string> {
  const row = await prisma.siteSetting.findUnique({
    where: { key: HOME_BACKGROUND_KEY },
    select: { value: true },
  });

  const value = row?.value?.trim();
  return value && value.length > 0 ? value : DEFAULT_HOME_BACKGROUND;
}
