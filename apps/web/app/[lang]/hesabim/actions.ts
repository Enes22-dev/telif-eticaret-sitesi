"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireSession,
  phoneSchema,
  fullNameSchema,
  pickLocalizedRequired,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import { translateFieldErrors } from "@/i18n/validation";
import { isSupportedCountry } from "@/lib/country-codes";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  --- ADRES ---
//  listMyAddresses()
//  createAddressAction(_, fd)   name="title" "fullName" "phone" "city"
//                               "district" "neighborhood" "fullAddress"
//                               "postalCode" "isDefault"
//  updateAddressAction(_, fd)   yukaridakiler + name="id"
//  deleteAddressAction(_, fd)   name="id"
//  setDefaultAddressAction(_, fd) name="id"
//
//  --- FAVORILER ---
//  listMyFavorites(page?)
//  toggleFavoriteAction(_, fd)  name="productId"
//
//  --- STOK BILDIRIMI ---
//  toggleStockAlertAction(_, fd) name="productId"
// ============================================================

export type AccountState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };


// MADDE 16.2 — Kaynak tuketimi sinirlari.
// Sinirsiz kayit tek bir hesapla veritabanini sisirmeye
// olanak tanir.
const MAX_ADDRESSES = 20;
const MAX_FAVORITES = 200;
const MAX_STOCK_ALERTS = 50;

// ============================================================
//  ADRES
// ============================================================

const addressSchema = z.object({
  title: z.string().trim().min(2, "Adres basligi girin.").max(50),
  fullName: fullNameSchema,
  phone: phoneSchema,
  // Yurt disi teslimat acik — ISO 3166-1 alpha-2.
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isSupportedCountry, "Ulke secin."),
  city: z.string().trim().min(2, "Il girin.").max(50),
  district: z.string().trim().min(2, "Ilce girin.").max(50),
  neighborhood: z.string().trim().max(100).optional().or(z.literal("")),
  // Ust sinir onemli: sinirsiz metin DB'yi sisirir ve
  // kargo etiketine sigmaz.
  fullAddress: z
    .string()
    .trim()
    .min(10, "Adres cok kisa.")
    .max(500, "Adres cok uzun."),
  postalCode: z.string().trim().max(12).optional().or(z.literal("")),
  isDefault: z.boolean().default(false),
}).superRefine((d, ctx) => {
  // Turkiye: 5 hane. Diger ulkeler: harf/rakam/bosluk/tire.
  if (!d.postalCode) return;
  const ok =
    d.country === "TR"
      ? /^\d{5}$/.test(d.postalCode)
      : /^[A-Za-z0-9][A-Za-z0-9 -]{1,10}$/.test(d.postalCode);
  if (!ok) {
    ctx.addIssue({
      code: "custom",
      path: ["postalCode"],
      message: d.country === "TR" ? "Posta kodu 5 haneli olmali." : "Posta kodu gecersiz.",
    });
  }
});

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}

export async function listMyAddresses() {
  const session = await requireSession();

  // MADDE 1.3 — userId filtresi zorunlu.
  return prisma.address.findMany({
    where: { userId: session.user.id, deletedAt: null },
    select: {
      id: true,
      title: true,
      fullName: true,
      phone: true,
      country: true,
      city: true,
      district: true,
      neighborhood: true,
      fullAddress: true,
      postalCode: true,
      isDefault: true,
      createdAt: true,
    },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    take: MAX_ADDRESSES,
  });
}

function parseAddressForm(formData: FormData) {
  return addressSchema.safeParse({
    title: formData.get("title"),
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    country: formData.get("country") ?? "TR",
    city: formData.get("city"),
    district: formData.get("district"),
    neighborhood: formData.get("neighborhood") ?? "",
    fullAddress: formData.get("fullAddress"),
    postalCode: formData.get("postalCode") ?? "",
    isDefault: formData.get("isDefault") === "on",
  });
}

export async function createAddressAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const parsed = parseAddressForm(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: t.errors.checkForm,
      fieldErrors: translateFieldErrors(fieldErrorsOf(parsed.error), t),
    };
  }

  const d = parsed.data;

  try {
    const count = await prisma.address.count({
      where: { userId: session.user.id, deletedAt: null },
    });

    if (count >= MAX_ADDRESSES) {
      return {
        status: "error",
        message: t.accountMsg.maxAddresses(MAX_ADDRESSES),
      };
    }

    // Ilk adres otomatik varsayilan olur.
    const shouldBeDefault = d.isDefault || count === 0;

    await prisma.$transaction(async (tx) => {
      // Tek bir varsayilan adres olabilir.
      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId: session.user.id, isDefault: true },
          data: { isDefault: false },
        });
      }

      await tx.address.create({
        data: {
          userId: session.user.id,
          title: d.title,
          fullName: d.fullName,
          phone: d.phone,
          country: d.country,
          city: d.city,
          district: d.district,
          neighborhood: orNull(d.neighborhood),
          fullAddress: d.fullAddress,
          postalCode: orNull(d.postalCode),
          isDefault: shouldBeDefault,
        },
      });
    });

    revalidatePath("/[lang]/hesabim/adreslerim", "page");
    return { status: "success", message: t.accountMsg.addressSaved };
  } catch (error) {
    console.error("[create-address] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

export async function updateAddressAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: t.errors.generic };

  const parsed = parseAddressForm(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: t.errors.checkForm,
      fieldErrors: translateFieldErrors(fieldErrorsOf(parsed.error), t),
    };
  }

  const d = parsed.data;

  try {
    // MADDE 1.3 (IDOR) — Adresin BU KULLANICIYA ait oldugunu
    // dogruluyoruz. Yalnizca id ile guncelleme yapsaydik
    // baskasinin adresi degistirilebilirdi.
    const owned = await prisma.address.findFirst({
      where: { id, userId: session.user.id, deletedAt: null },
      select: { id: true },
    });

    if (!owned) {
      // "Size ait degil" DEMIYORUZ — kaydin varligi sizmasin.
      return { status: "error", message: t.accountMsg.addressNotFound };
    }

    await prisma.$transaction(async (tx) => {
      if (d.isDefault) {
        await tx.address.updateMany({
          where: { userId: session.user.id, isDefault: true },
          data: { isDefault: false },
        });
      }

      await tx.address.update({
        where: { id },
        data: {
          title: d.title,
          fullName: d.fullName,
          phone: d.phone,
          country: d.country,
          city: d.city,
          district: d.district,
          neighborhood: orNull(d.neighborhood),
          fullAddress: d.fullAddress,
          postalCode: orNull(d.postalCode),
          isDefault: d.isDefault,
        },
      });
    });

    revalidatePath("/[lang]/hesabim/adreslerim", "page");
    return { status: "success", message: t.accountMsg.addressUpdated };
  } catch (error) {
    console.error("[update-address] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

/**
 * Adresi siler (soft delete).
 *
 * MADDE 6.1 — Fiziksel silme YOK. Gecmis siparislerin
 * adres bilgisi Order icinde snapshot olarak duruyor,
 * ama adres kaydinin kendisi de referans olarak korunur.
 */
export async function deleteAddressAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: t.errors.generic };

  try {
    const address = await prisma.address.findFirst({
      where: { id, userId: session.user.id, deletedAt: null },
      select: { id: true, isDefault: true },
    });

    if (!address) return { status: "error", message: t.accountMsg.addressNotFound };

    await prisma.$transaction(async (tx) => {
      await tx.address.update({
        where: { id },
        data: { deletedAt: new Date(), isDefault: false },
      });

      // Varsayilan adres silindiyse baska bir adres
      // varsayilan yapilir; kullanici checkout'ta
      // adressiz kalmasin.
      if (address.isDefault) {
        const next = await tx.address.findFirst({
          where: { userId: session.user.id, deletedAt: null },
          select: { id: true },
          orderBy: { createdAt: "desc" },
        });

        if (next) {
          await tx.address.update({
            where: { id: next.id },
            data: { isDefault: true },
          });
        }
      }
    });

    revalidatePath("/[lang]/hesabim/adreslerim", "page");
    return { status: "success", message: t.accountMsg.addressDeleted };
  } catch (error) {
    console.error("[delete-address] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

export async function setDefaultAddressAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: t.errors.generic };

  try {
    const owned = await prisma.address.findFirst({
      where: { id, userId: session.user.id, deletedAt: null },
      select: { id: true },
    });

    if (!owned) return { status: "error", message: t.accountMsg.addressNotFound };

    await prisma.$transaction([
      prisma.address.updateMany({
        where: { userId: session.user.id, isDefault: true },
        data: { isDefault: false },
      }),
      prisma.address.update({ where: { id }, data: { isDefault: true } }),
    ]);

    revalidatePath("/[lang]/hesabim/adreslerim", "page");
    return { status: "success", message: t.accountMsg.defaultAddressUpdated };
  } catch (error) {
    console.error("[set-default-address] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  FAVORILER
// ============================================================

export async function listMyFavorites(page = 1) {
  const session = await requireSession();
  const { locale } = await getI18n();

  const PAGE_SIZE = 24;
  const safePage = Math.min(Math.max(1, Math.floor(page)), 50);

  const where = { userId: session.user.id };

  const [favorites, total] = await Promise.all([
    prisma.favorite.findMany({
      where,
      select: {
        id: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            slug: true,
            name: true,
            nameEn: true,
            nameRu: true,
            nameAr: true,
            basePrice: true,
            isActive: true,
            deletedAt: true,
            images: {
              select: { url: true, altText: true },
              orderBy: { sortOrder: "asc" },
              take: 1,
            },
            variants: {
              where: { deletedAt: null, isActive: true },
              select: { stock: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.favorite.count({ where }),
  ]);

  return {
    favorites: favorites.map((f) => ({
      id: f.id,
      productId: f.product.id,
      slug: f.product.slug,
      name: pickLocalizedRequired(f.product, "name", locale),
      price: f.product.basePrice.toFixed(2),
      image: f.product.images[0] ?? null,
      // Arsivlenen urun favorilerden SILINMEZ; "artik
      // satista degil" olarak gosterilir. Kullanicinin
      // listesinden habersizce kayit yok olmasin.
      isAvailable: f.product.isActive && f.product.deletedAt === null,
      inStock: f.product.variants.some((v) => v.stock > 0),
    })),
    total,
    page: safePage,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

/**
 * Favoriye ekler veya cikarir.
 *
 * Tek action ile iki islem: arayuzde kalp ikonu tek
 * butondur, iki ayri uc gereksiz karmasiklik olurdu.
 */
export async function toggleFavoriteAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const productId = String(formData.get("productId") ?? "");
  if (!productId || productId.length > 40) {
    return { status: "error", message: t.errors.generic };
  }

  try {
    const existing = await prisma.favorite.findUnique({
      where: {
        userId_productId: { userId: session.user.id, productId },
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      revalidatePath("/[lang]/hesabim/favorilerim", "page");
      return { status: "success", message: t.accountMsg.favoriteRemoved };
    }

    // Urunun gercekten var oldugunu dogruluyoruz: uydurma
    // id ile kayit olusturulmasin.
    const product = await prisma.product.findFirst({
      where: { id: productId, deletedAt: null, isActive: true },
      select: { id: true },
    });

    if (!product) return { status: "error", message: t.accountMsg.productNotFound };

    const count = await prisma.favorite.count({
      where: { userId: session.user.id },
    });

    if (count >= MAX_FAVORITES) {
      return {
        status: "error",
        message: t.accountMsg.maxFavorites(MAX_FAVORITES),
      };
    }

    await prisma.favorite.create({
      data: { userId: session.user.id, productId },
    });

    revalidatePath("/[lang]/hesabim/favorilerim", "page");
    return { status: "success", message: t.accountMsg.favoriteAdded };
  } catch (error) {
    console.error("[toggle-favorite] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  STOKA GELINCE HABER VER — MADDE 13.1
// ============================================================

/**
 * Stok bildirimi kaydi olusturur veya kaldirir.
 *
 * Oturum ZORUNLU. Misafir kullaniciya acik olsaydi, bu uc
 * bir e-posta bombardimani aracina donerdi: saldirgan
 * baskasinin adresini yazip bildirim yagdirabilirdi.
 */
export async function toggleStockAlertAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const productId = String(formData.get("productId") ?? "");
  if (!productId || productId.length > 40) {
    return { status: "error", message: t.errors.generic };
  }

  try {
    const existing = await prisma.backInStockAlert.findUnique({
      where: {
        userId_productId: { userId: session.user.id, productId },
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.backInStockAlert.delete({ where: { id: existing.id } });
      return { status: "success", message: t.accountMsg.stockAlertCancelled };
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, deletedAt: null, isActive: true },
      select: { id: true },
    });

    if (!product) return { status: "error", message: t.accountMsg.productNotFound };

    const count = await prisma.backInStockAlert.count({
      where: { userId: session.user.id, notifiedAt: null },
    });

    if (count >= MAX_STOCK_ALERTS) {
      return {
        status: "error",
        message: t.accountMsg.maxStockAlerts(MAX_STOCK_ALERTS),
      };
    }

    await prisma.backInStockAlert.create({
      data: { userId: session.user.id, productId },
    });

    return {
      status: "success",
      message: t.accountMsg.stockAlertSet,
    };
  } catch (error) {
    console.error("[toggle-stock-alert] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

/**
 * Kullanicinin bu urunu favoriye alip almadigini doner.
 * Urun sayfasinda kalp ikonunun durumunu belirlemek icin.
 */
export async function getProductInteractionState(productId: string) {
  const session = await requireSession().catch(() => null);

  // Giris yapmamis kullanici icin sessizce "false" doner;
  // hata firlatmak urun sayfasini kirardi.
  if (!session) return { isFavorite: false, hasStockAlert: false };

  const [favorite, alert] = await Promise.all([
    prisma.favorite.findUnique({
      where: { userId_productId: { userId: session.user.id, productId } },
      select: { id: true },
    }),
    prisma.backInStockAlert.findUnique({
      where: { userId_productId: { userId: session.user.id, productId } },
      select: { id: true },
    }),
  ]);

  return { isFavorite: Boolean(favorite), hasStockAlert: Boolean(alert) };
}