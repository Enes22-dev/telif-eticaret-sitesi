"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireSession,
  getCart,
  MAX_CART_ITEMS,
  MAX_QUANTITY_PER_ITEM,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  addToCartAction(_, fd)      name="variantId" name="quantity"
//  updateQuantityAction(_, fd) name="itemId"    name="quantity"
//  removeFromCartAction(_, fd) name="itemId"
//  clearCartAction()           parametresiz
//  fixCartAction()             sorunlu satirlari temizler
//
//  Donen durumlar: "idle" | "error" | "success"
//
//  NOT: Misafir sepeti YOKTUR. Tum action'lar oturum ister;
//  giris yapmamis kullanici UnauthorizedError alir ve
//  cagiran taraf /giris'e yonlendirir.
// ============================================================

export type CartState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };


const addSchema = z.object({
  variantId: z.string().min(1).max(40),
  quantity: z.coerce
    .number()
    .int()
    .min(1, "Adet en az 1 olmali.")
    .max(MAX_QUANTITY_PER_ITEM, `En fazla ${MAX_QUANTITY_PER_ITEM} adet.`),
});

/**
 * Kullanicinin sepetini bulur, yoksa olusturur.
 *
 * upsert kullaniliyor: es zamanli iki istek geldiginde
 * "once bak, yoksa olustur" deseni iki sepet yaratabilir.
 * userId uzerindeki unique kisit + upsert bunu engeller.
 */
async function ensureCart(userId: string): Promise<string> {
  const cart = await prisma.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
    select: { id: true },
  });
  return cart.id;
}

// ============================================================
//  EKLE
// ============================================================

export async function addToCartAction(
  _prev: CartState,
  formData: FormData,
): Promise<CartState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const parsed = addSchema.safeParse({
    variantId: formData.get("variantId"),
    quantity: formData.get("quantity") ?? 1,
  });

  if (!parsed.success) {
    return { status: "error", message: t.errors.invalidRequest };
  }

  const { variantId, quantity } = parsed.data;

  try {
    // MADDE 1.1 — Fiyat, stok ve yayin durumu client'tan
    // DEGIL, veritabanindan okunur.
    const variant = await prisma.productVariant.findFirst({
      where: {
        id: variantId,
        deletedAt: null,
        isActive: true,
        product: { deletedAt: null, isActive: true },
      },
      select: { id: true, stock: true, product: { select: { name: true } } },
    });

    if (!variant) {
      return { status: "error", message: t.cartMsg.notForSale };
    }

    if (variant.stock === 0) {
      return { status: "error", message: t.cartMsg.outOfStock };
    }

    const cartId = await ensureCart(session.user.id);

    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
      select: { id: true, quantity: true },
    });

    // Sepette zaten varsa adet UZERINE EKLENIR.
    const newQuantity = (existing?.quantity ?? 0) + quantity;

    if (newQuantity > MAX_QUANTITY_PER_ITEM) {
      return {
        status: "error",
        message: t.cartMsg.maxPerItem(MAX_QUANTITY_PER_ITEM),
      };
    }

    // Stok kontrolu TOPLAM adet uzerinden. Tek tek ekleyerek
    // stogun uzerine cikmak engellenir.
    if (newQuantity > variant.stock) {
      return {
        status: "error",
        message: t.cartMsg.onlyNInStock(variant.stock),
      };
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQuantity },
      });
    } else {
      // MADDE 16.2 — Farkli urun sayisi siniri.
      const itemCount = await prisma.cartItem.count({ where: { cartId } });

      if (itemCount >= MAX_CART_ITEMS) {
        return {
          status: "error",
          message: t.cartMsg.maxItems(MAX_CART_ITEMS),
        };
      }

      await prisma.cartItem.create({
        data: { cartId, variantId, quantity },
      });
    }

    // Yeni urun eklendi: terk edilmis sepet hatirlatmasi
    // sifirlanir, aksi halde aktif kullaniciya gereksiz
    // mail gider (MADDE 13.1).
    await prisma.cart.update({
      where: { id: cartId },
      data: { abandonedEmailSentAt: null },
    });

    revalidatePath("/[lang]/sepet", "page");
    return { status: "success", message: t.cartMsg.added };
  } catch (error) {
    console.error("[add-to-cart] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  ADET GUNCELLE
// ============================================================

const updateSchema = z.object({
  itemId: z.string().min(1).max(40),
  quantity: z.coerce.number().int().min(1).max(MAX_QUANTITY_PER_ITEM),
});

export async function updateQuantityAction(
  _prev: CartState,
  formData: FormData,
): Promise<CartState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const parsed = updateSchema.safeParse({
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
  });

  if (!parsed.success) {
    return { status: "error", message: t.cartMsg.invalidQuantity };
  }

  const { itemId, quantity } = parsed.data;

  try {
    // MADDE 1.3 (IDOR) — Satirin BU KULLANICIYA ait oldugunu
    // sorgu icinde dogruluyoruz. Yalnizca itemId ile guncelleme
    // yapsaydik, baskasinin sepetini degistirmek mumkun olurdu.
    const item = await prisma.cartItem.findFirst({
      where: { id: itemId, cart: { userId: session.user.id } },
      select: {
        id: true,
        variant: { select: { stock: true, isActive: true, deletedAt: true } },
      },
    });

    if (!item) {
      // "Size ait degil" DEMIYORUZ: satirin var olup olmadigi
      // bilgisi de sizmasin.
      return { status: "error", message: t.cartMsg.itemNotFound };
    }

    if (item.variant.deletedAt || !item.variant.isActive) {
      return { status: "error", message: t.cartMsg.noLongerForSale };
    }

    if (quantity > item.variant.stock) {
      return {
        status: "error",
        message: t.cartMsg.onlyNInStock(item.variant.stock),
      };
    }

    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    revalidatePath("/[lang]/sepet", "page");
    return { status: "success", message: t.cartMsg.updated };
  } catch (error) {
    console.error("[update-quantity] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  SIL
// ============================================================

export async function removeFromCartAction(
  _prev: CartState,
  formData: FormData,
): Promise<CartState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const itemId = String(formData.get("itemId") ?? "");
  if (!itemId || itemId.length > 40) {
    return { status: "error", message: t.errors.invalidRequest };
  }

  try {
    // deleteMany + userId kosulu: baskasinin satirini
    // silmek imkansiz. deleteMany kayit bulamazsa hata
    // firlatmaz, count 0 doner.
    const result = await prisma.cartItem.deleteMany({
      where: { id: itemId, cart: { userId: session.user.id } },
    });

    if (result.count === 0) {
      return { status: "error", message: t.cartMsg.itemNotFound };
    }

    revalidatePath("/[lang]/sepet", "page");
    return { status: "success", message: t.cartMsg.removed };
  } catch (error) {
    console.error("[remove-from-cart] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

export async function clearCartAction(): Promise<CartState> {
  const { t } = await getI18n();
  const session = await requireSession();

  try {
    await prisma.cartItem.deleteMany({
      where: { cart: { userId: session.user.id } },
    });

    revalidatePath("/[lang]/sepet", "page");
    return { status: "success", message: t.cartMsg.cleared };
  } catch (error) {
    console.error("[clear-cart] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

/**
 * Sorunlu satirlari temizler.
 *
 * Urun yayindan kalkmis veya stok tukenmisse kullanici
 * odemeye gecemez. Bu action tek tikla sepeti duzeltir;
 * yeterli stok varsa adet stok seviyesine cekilir.
 */
export async function fixCartAction(): Promise<CartState> {
  const { t } = await getI18n();
  const session = await requireSession();

  try {
    const cart = await getCart(session.user.id);

    const toRemove = cart.lines
      .filter((l) => l.problem === "UNAVAILABLE" || l.problem === "OUT_OF_STOCK")
      .map((l) => l.itemId);

    const toReduce = cart.lines.filter(
      (l) => l.problem === "INSUFFICIENT_STOCK",
    );

    if (toRemove.length === 0 && toReduce.length === 0) {
      return { status: "success", message: t.cartMsg.noProblems };
    }

    await prisma.$transaction([
      prisma.cartItem.deleteMany({
        where: { id: { in: toRemove }, cart: { userId: session.user.id } },
      }),
      ...toReduce.map((l) =>
        prisma.cartItem.updateMany({
          where: { id: l.itemId, cart: { userId: session.user.id } },
          data: { quantity: l.availableStock },
        }),
      ),
    ]);

    revalidatePath("/[lang]/sepet", "page");
    return { status: "success", message: t.cartMsg.fixed };
  } catch (error) {
    console.error("[fix-cart] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  OKUMA — sunucu bileseninden cagrilir
// ============================================================

export async function getMyCart() {
  const session = await requireSession();
  const { locale } = await getI18n();
  return getCart(session.user.id, undefined, locale);
}