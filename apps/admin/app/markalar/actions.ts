"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import {
  requireAdmin,
  slugify,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  brandSchema,
} from "@telif-eticaret/core";

// ============================================================
//  MARKA YONETIMI
//
//  (Telif)-ETicaret-Sitesi / demo-sade / demo-klasik / demo-modern buradan yonetilir. Marka,
//  urunun HANGI MARKA ALTINDA satildigini soyler; musteri
//  tarafinda marka sayfasi ve urun kartindaki etiket buradan
//  beslenir.
//
//  Konum notu: bu dosya once kategori ekraninin, sonra
//  "Sayfalarımız" (koleksiyonlar) ekraninin icindeydi. Enes
//  talebi: markalar Vitrin altinda KENDI sayfasina tasindi —
//  "Sayfalarımız"in bir alt basligi degil, ayri bir vitrin ogesi.
//
//  ARAYUZ SOZLESMESI
//    createBrandAction(_, fd)   name="name" "slug" "logoUrl" "isActive"
//    updateBrandAction(_, fd)   yukaridakiler + name="id"
//    deleteBrandAction(_, fd)   name="id"
//    listBrands()
//
//  DELETE NEDEN "ARSIVLEME" DEGIL — Enes talebi: markalarin
//  goruntulenebilecegi bir "arsiv" ekrani YOK (urunlerdeki
//  "Silinmişler dahil" gibi bir filtre markalarda hic olmadi).
//  Soft-delete + "arsivlendi" mesaji bu yuzden yalniz kafa
//  karistiriyordu: kullanici acisindan marka zaten GORUNMEZ
//  OLUYORDU, ama panel "silindi" degil "arsivlendi" diyordu.
//  Baglı urun sayisi 0 olmadan zaten silinemedigi icin (asagida)
//  gercek bir silme guvenli — hicbir urun markasiz kalmaz.
// ============================================================

export type CatalogState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";

/** Prisma benzersizlik ihlali mi? */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

/** Bos string'i null'a cevirir — opsiyonel iliskiler icin. */
function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}

export async function createBrandAction(
  _prev: CatalogState,
  formData: FormData,
): Promise<CatalogState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = brandSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    logoUrl: formData.get("logoUrl") ?? "",
    isActive: formData.get("isActive") !== "off",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const created = await prisma.brand.create({
      data: {
        name: d.name,
        slug: d.slug ?? slugify(d.name),
        logoUrl: orNull(d.logoUrl),
        isActive: d.isActive,
      },
      select: { id: true, name: true, slug: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "BRAND_CREATED",
      entityType: "Brand",
      entityId: created.id,
      newValue: created,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/markalar");
    return { status: "success", message: "Marka olusturuldu." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { status: "error", message: "Bu slug zaten kullaniliyor." };
    }
    console.error("[create-brand] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function updateBrandAction(
  _prev: CatalogState,
  formData: FormData,
): Promise<CatalogState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  const parsed = brandSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    logoUrl: formData.get("logoUrl") ?? "",
    isActive: formData.get("isActive") !== "off",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const before = await prisma.brand.findUnique({
      where: { id },
      select: { name: true, slug: true, isActive: true },
    });

    if (!before) return { status: "error", message: "Marka bulunamadi." };

    const updated = await prisma.brand.update({
      where: { id },
      data: {
        name: d.name,
        slug: d.slug ?? slugify(d.name),
        logoUrl: orNull(d.logoUrl),
        isActive: d.isActive,
      },
      select: { name: true, slug: true, isActive: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "BRAND_UPDATED",
      entityType: "Brand",
      entityId: id,
      oldValue: before,
      newValue: updated,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/markalar");
    return { status: "success", message: "Marka guncellendi." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { status: "error", message: "Bu slug zaten kullaniliyor." };
    }
    console.error("[update-brand] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function deleteBrandAction(
  _prev: CatalogState,
  formData: FormData,
): Promise<CatalogState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  try {
    const brand = await prisma.brand.findUnique({
      where: { id },
      select: { name: true, slug: true },
    });

    if (!brand) return { status: "error", message: "Marka bulunamadi." };

    const productCount = await prisma.product.count({
      where: { brandId: id, deletedAt: null },
    });

    if (productCount > 0) {
      return {
        status: "error",
        message: `Bu markaya bagli ${productCount} urun var. Once urunleri baska bir markaya tasiyin veya silin.`,
      };
    }

    // Gercek (fiziksel) silme — yukaridaki kontrol sifir urun
    // kaldigini garantiledigi icin hicbir urun markasiz kalmaz.
    await prisma.brand.delete({ where: { id } });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "BRAND_DELETED",
      entityType: "Brand",
      entityId: id,
      oldValue: { name: brand.name, slug: brand.slug },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/markalar");
    return { status: "success", message: "Marka silindi." };
  } catch (error) {
    console.error("[delete-brand] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  OKUMA
// ============================================================

export async function listBrands() {
  await requireAdmin();

  return prisma.brand.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      isActive: true,
      /*
        where: { deletedAt: null } BURADA ONEMLI. Onceki halde
        filtresizdi — silinen (soft-delete) bir urun bile
        markanin "ürün sayisi"na dahil oluyordu. Sonuc: "urunu
        sildim ama hala markanin altinda gorunuyor" sikayeti —
        aslinda urun gercekten silinmisti, sadece bu sayac yanlis
        urunleri de sayiyordu.
      */
      _count: { select: { products: { where: { deletedAt: null } } } },
    },
    orderBy: { name: "asc" },
    take: 500,
  });
}

// ============================================================
//  MARKA ALTINDAKI URUNLER
//
//  Enes talebi: markayi duzenlerken hemen altinda o markaya
//  bagli urunler gorunsun, buradan silinebilsin. URUN EKLEME
//  AKISINA (apps/admin/app/urunler) HIC DOKUNULMADI — silme de
//  ayni deleteProductAction'i (simple-actions.ts) kullaniyor,
//  ikinci bir silme yolu icat edilmedi.
// ============================================================

export type BrandProductRow = {
  id: string;
  name: string;
  slug: string;
  /** Decimal client'a serialize edilemez — burada string'e cevrilir. */
  basePrice: string;
  isActive: boolean;
};

export async function listBrandProducts(
  brandId: string,
): Promise<BrandProductRow[]> {
  await requireAdmin();

  if (!brandId || brandId.length > 40) return [];

  const products = await prisma.product.findMany({
    where: { brandId, deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      basePrice: true,
      isActive: true,
    },
    orderBy: { name: "asc" },
    take: 200,
  });

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    basePrice: p.basePrice.toFixed(2),
    isActive: p.isActive,
  }));
}
