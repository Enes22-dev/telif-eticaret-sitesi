import { z } from "zod";
import { isOwnMediaUrl } from "../media/urls";

// ============================================================
//  MADDE 1.5 — Katalog girdi dogrulamasi
//
//  Bu semalar YALNIZCA admin tarafinda kullanilir. Musteri
//  tarafi katalogda yazma islemi yapmaz; fiyat ve stok gibi
//  alanlar hicbir kosulda client'tan gelmez (MADDE 1.4).
// ============================================================

/**
 * Turkce karakterleri koruyarak URL'e uygun slug uretir.
 *
 * Neden hazir kutuphane degil: cogu slugify paketi Turkce
 * karakterleri yanlis cevirir ("ı" → "" veya "i" yerine "1").
 * Kendi haritamiz dogru sonuc verir ve bagimlilik eklemez
 * (MADDE 14.1).
 */
const TR_MAP: Record<string, string> = {
  ç: "c",
  Ç: "c",
  ğ: "g",
  Ğ: "g",
  ı: "i",
  I: "i",
  İ: "i",
  i: "i",
  ö: "o",
  Ö: "o",
  ş: "s",
  Ş: "s",
  ü: "u",
  Ü: "u",
};

export function slugify(input: string): string {
  return input
    .split("")
    .map((ch) => TR_MAP[ch] ?? ch)
    .join("")
    .toLowerCase()
    // Aksanli latin karakterleri sadelestir (é → e).
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Harf, rakam ve tire disindaki her seyi tireye cevir.
    .replace(/[^a-z0-9]+/g, "-")
    // Bastaki ve sondaki tireleri at, tekrarlari teke indir.
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 120);
}

/**
 * Slug alani.
 *
 * Kullanici elle de girebilir; o durumda yine normalize edilir.
 * Bos kalirsa cagiran taraf isimden uretir.
 */
export const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug bos olamaz.")
  .max(120)
  .transform(slugify)
  .refine((v) => v.length > 0, "Gecerli bir slug uretilemedi.");

/**
 * Para alani.
 *
 * String olarak alinip Decimal'e cevrilecek sekilde dogrulanir.
 * Float ASLA kullanilmaz: 0.1 + 0.2 = 0.30000000000000004 hatasi
 * e-ticarette gercek para kaybidir.
 *
 * Ust sinir kasitli: yanlislikla 99999999 TL fiyat girilmesini
 * ve Decimal(10,2) tasmasini onler.
 */
export const priceSchema = z
  .string()
  .trim()
  .regex(/^\d{1,8}([.,]\d{1,2})?$/, "Gecerli bir fiyat girin.")
  .transform((v) => v.replace(",", "."))
  .refine((v) => Number(v) >= 0, "Fiyat negatif olamaz.")
  .refine((v) => Number(v) <= 99_999_999, "Fiyat cok yuksek.");

/** Stok — negatif olamaz, makul bir ust sinir var. */
export const stockSchema = z.coerce
  .number()
  .int("Stok tam sayi olmali.")
  .min(0, "Stok negatif olamaz.")
  .max(1_000_000, "Stok degeri cok yuksek.");

/**
 * Metin alanlari.
 *
 * Ust sinirlar DoS icin onemli: sinirsiz uzunlukta aciklama
 * hem DB'yi sisirir hem de sayfa render'ini yavaslatir.
 * XSS koruması burada DEGIL, cikti tarafinda yapilir —
 * React zaten varsayilan olarak kacisi uygular.
 *
 * longTextSchema ust siniri 10.000'den 50.000'e cikarildi
 * (Enes talebi — canli geri bildirim). Detayli urun aciklamalari
 * bu sinira takiliyordu; yazi yarida "kesiliyormus" gibi
 * gorunuyordu (aslinda textarea maxLength'e ulasinca daha fazla
 * karakter kabul etmiyordu). 50.000 karakter yine de bir ust
 * sinir — gercekten sinirsiz DB'yi ve render suresini riske atar.
 */
const nameSchema = z.string().trim().min(2, "En az 2 karakter.").max(150);
const shortTextSchema = z.string().trim().max(300).optional().or(z.literal(""));
const longTextSchema = z.string().trim().max(50_000).optional().or(z.literal(""));

/**
 * COK DILLI ICERIK — Rusca / Ingilizce / Arapca (Enes talebi).
 *
 * "name"/"description"/"shortDesc" TURKCE kabul edilir ve
 * ZORUNLUDUR (nameSchema min(2) ister). Ceviriler ise HER ZAMAN
 * OPSIYONEL — musteri (veya bir cevirmen) zaman icinde doldurur;
 * bos birakilan urun/kategori panelde HATA VERMEMELI. Uzunluk
 * sinirlari Turkce karsiligiyla aynidir.
 */
const nameTranslationSchema = z.string().trim().max(150).optional().or(z.literal(""));

/**
 * Gorsel adresi.
 *
 * MADDE 1.9 (SSRF) — Yalnizca kendi depolama alanimizdan
 * gelen adresler kabul edilir. Rastgele bir URL kabul edersek
 * admin panelinden ic aga istek attirilabilir veya harici
 * icerik gomulebilir.
 */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    isOwnMediaUrl,
    "Gorsel adresi kendi medya kutuphanemizden olmali. Medya sayfasindan URL kopyalayin.",
  )
  .optional()
  .or(z.literal(""));

// ============================================================
//  TAKSONOMI
// ============================================================

export const categorySchema = z.object({
  name: nameSchema,
  nameRu: nameTranslationSchema,
  nameEn: nameTranslationSchema,
  nameAr: nameTranslationSchema,
  slug: slugSchema.optional(),
  // longTextSchema (50.000 karakter) — urun aciklamasiyla ayni
  // sinir (Enes talebi). Kategori aciklamasi da uzun, detayli
  // metin barindirabilmeli.
  description: longTextSchema,
  descriptionRu: longTextSchema,
  descriptionEn: longTextSchema,
  descriptionAr: longTextSchema,
  imageUrl: imageUrlSchema,

  /**
   * Kategorinin bagli oldugu SAYFA (TELIF_ETICARET / demo-sade / demo-klasik / ...).
   *
   * Sistemin temel kurali: kategori sayfaya aittir.
   * "TELIF_ETICARET / Nargile" ile "demo-sade / Nargile" ayri kategorilerdir.
   *
   * Bos birakilabilir ama SAYFASI OLMAYAN KATEGORI MUSTERI
   * TARAFINDA HIC GORUNMEZ. Bos gecmeye izin veriyoruz cunku
   * sistem sayfa kavramindan once olusmus kategoriler var;
   * yonetim paneli bunlari "Sayfa atanmamis" diye isaretler.
   */
  collectionId: z.string().max(40).optional().or(z.literal("")),

  parentId: z.string().max(40).optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const brandSchema = z.object({
  name: nameSchema,
  slug: slugSchema.optional(),
  logoUrl: imageUrlSchema,
  isActive: z.boolean().default(true),
});

export const collectionSchema = z.object({
  name: nameSchema,
  slug: slugSchema.optional(),
  description: shortTextSchema,
  imageUrl: imageUrlSchema,
  isActive: z.boolean().default(true),
});

// ============================================================
//  URUN
// ============================================================

export const productSchema = z.object({
  name: nameSchema,
  nameRu: nameTranslationSchema,
  nameEn: nameTranslationSchema,
  nameAr: nameTranslationSchema,
  slug: slugSchema.optional(),
  description: longTextSchema,
  descriptionRu: longTextSchema,
  descriptionEn: longTextSchema,
  descriptionAr: longTextSchema,
  shortDesc: shortTextSchema,
  shortDescRu: shortTextSchema,
  shortDescEn: shortTextSchema,
  shortDescAr: shortTextSchema,

  basePrice: priceSchema,
  compareAtPrice: priceSchema.optional().or(z.literal("")),

  categoryId: z.string().min(1, "Kategori secin.").max(40),
  brandId: z.string().max(40).optional().or(z.literal("")),

  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),

  metaTitle: z.string().trim().max(70).optional().or(z.literal("")),
  metaDescription: z.string().trim().max(160).optional().or(z.literal("")),
});

/**
 * SKU — stok kodu.
 *
 * Buyuk harf, rakam ve tire. Bosluk ve ozel karakter yok:
 * barkod sistemleri ve CSV disa aktarimlarda sorun cikarir.
 */
export const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, "SKU en az 3 karakter.")
  .max(50)
  .regex(/^[A-Z0-9-]+$/, "SKU yalnizca harf, rakam ve tire icerebilir.");

export const variantSchema = z.object({
  sku: skuSchema,
  name: z.string().trim().min(1, "Varyant adi bos olamaz.").max(100),
  // Cok dilli varyant adi — bos birakilabilir (Turkceye duser).
  nameEn: z.string().trim().max(100).optional().or(z.literal("")),
  nameRu: z.string().trim().max(100).optional().or(z.literal("")),
  nameAr: z.string().trim().max(100).optional().or(z.literal("")),
  colorName: z.string().trim().max(50).optional().or(z.literal("")),
  sizeName: z.string().trim().max(50).optional().or(z.literal("")),
  price: priceSchema,
  stock: stockSchema,
  isActive: z.boolean().default(true),
});

// ============================================================
//  MUSTERI TARAFI — LISTELEME
//
//  MADDE 16.2 — Sinirlar client'a birakilmaz.
// ============================================================

export const PRODUCT_PAGE_SIZE = 24;
const MAX_PRODUCT_PAGE = 100; // 2.400 urun tavani

export const productListSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PRODUCT_PAGE).default(1),

  // Arama metni: uzunluk sinirli, Prisma parametreli sorguya gider.
  q: z.string().trim().max(100).optional(),

  categorySlug: z.string().trim().max(120).optional(),
  brandSlug: z.string().trim().max(120).optional(),
  collectionSlug: z.string().trim().max(120).optional(),

  minPrice: z.coerce.number().min(0).max(99_999_999).optional(),
  maxPrice: z.coerce.number().min(0).max(99_999_999).optional(),

  // Serbest metin siralama KABUL EDILMEZ. Client "orderBy"
  // ifadesi gonderip sorgu yapisini etkileyemez.
  sort: z
    .enum(["newest", "price-asc", "price-desc", "name-asc"])
    .default("newest"),

  inStockOnly: z.coerce.boolean().default(false),
});

export type ProductListInput = z.input<typeof productListSchema>;

// ============================================================
//  BASIT URUN FORMU — yeni yonetim ekrani
//
//  Neden ayri sema: productSchema tam formun semasidir
//  (SEO, ustu cizili fiyat, kisa aciklama, marka...). Basit
//  ekran bunlarin cogunu sormaz ve KARSILIGINDA stok ile
//  gorsel adresini sorar. Iki formu tek semaya sikistirmak
//  her iki tarafta da opsiyonel alan yigini birakirdi.
//
//  Fiyat + stok burada birlikte alinir; action tarafinda
//  otomatik olarak tek bir varsayilan varyant acilir. Sepet,
//  siparis ve stok rezervasyonu varyanta bagli calisir —
//  bu yapiyi bozmadan formu sadelestiriyoruz.
// ============================================================

/**
 * PLU / stok kodu — dokumanda "PLU", (Telif)-ETicaret-Sitesi'te SKU.
 *
 * Opsiyoneldir: bos birakilirsa action urun adindan
 * benzersiz bir kod uretir. Yonetici kendi barkod
 * sistemini kullaniyorsa elle girebilir.
 */
export const optionalSkuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(50)
  .regex(/^[A-Z0-9-]*$/, "Kod yalnizca harf, rakam ve tire icerebilir.")
  .optional()
  .or(z.literal(""));

export const simpleProductSchema = z.object({
  name: nameSchema,
  nameRu: nameTranslationSchema,
  nameEn: nameTranslationSchema,
  nameAr: nameTranslationSchema,
  slug: slugSchema.optional(),

  /** Dokumandaki "PLU" alani. */
  sku: optionalSkuSchema,

  shortDesc: shortTextSchema,
  shortDescRu: shortTextSchema,
  shortDescEn: shortTextSchema,
  shortDescAr: shortTextSchema,
  description: longTextSchema,
  descriptionRu: longTextSchema,
  descriptionEn: longTextSchema,
  descriptionAr: longTextSchema,

  categoryId: z.string().min(1, "Kategori secin.").max(40),
  brandId: z.string().max(40).optional().or(z.literal("")),

  price: priceSchema,
  stock: stockSchema,

  /**
   * Dokuman §12 — Urun formunda dosya YUKLEME YOKTUR.
   * Yalnizca medya kutuphanesinden kopyalanan adres kabul edilir.
   */
  imageUrl: imageUrlSchema,

  /** Bos string = atolye sayfasinda gosterilmez. */
  atelierPart: z
    .enum(["SISE", "LULE", "MARPUC", "SER"])
    .optional()
    .or(z.literal("")),

  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),

  /**
   * Kart rozetleri — dokuman 9-13.
   *
   * "Tukendi" BURADA YOK: o stok ve satis durumundan
   * HESAPLANIR. Elle bir kutu olsaydi, stok bitince
   * isaretlemeyi unutan biri yuzunden satilamayan urun
   * satista gorunurdu.
   */
  isDiscount: z.boolean().default(false),
  isPopular: z.boolean().default(false),
  isNew: z.boolean().default(false),
});

export type SimpleProductInput = z.infer<typeof simpleProductSchema>;

// ============================================================
//  MEDYA KUTUPHANESI — LISTELEME
//
//  MADDE 16.2 — sayfa boyutu ve sayfa numarasi client'a
//  birakilmaz. "limit=100000" gonderilerek tum kutuphane
//  tek istekte cekilemesin.
// ============================================================

export const MEDIA_PAGE_SIZES = [20, 50, 100] as const;

export const mediaListSchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  perPage: z.coerce
    .number()
    .int()
    .refine(
      (v) => (MEDIA_PAGE_SIZES as readonly number[]).includes(v),
      "Gecersiz sayfa boyutu.",
    )
    .default(50),
  /** Dosya adina gore arama. */
  q: z.string().trim().max(100).optional(),
});

export type MediaListInput = z.input<typeof mediaListSchema>;

export type CategoryInput = z.infer<typeof categorySchema>;
export type BrandInput = z.infer<typeof brandSchema>;
export type CollectionInput = z.infer<typeof collectionSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type VariantInput = z.infer<typeof variantSchema>;
export type SimpleProductFields = z.input<typeof simpleProductSchema>;
