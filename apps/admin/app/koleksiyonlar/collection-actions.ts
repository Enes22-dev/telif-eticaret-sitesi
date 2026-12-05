"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import {
  requireAdmin,
  slugify,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  collectionSchema,
} from "@telif-eticaret/core";

// ============================================================
//  KOLEKSIYON (SAYFALARIMIZ) — CRUD
//
//  Koleksiyon urunlerin SAHIBI degildir, gruplamasidir:
//  bir urun birden fazla koleksiyonda gorunebilir ve
//  koleksiyondan cikarilmasi urunu etkilemez.
//
//  ARAYUZ SOZLESMESI
//    createCollectionAction(_, fd)   name="name" "slug" "description"
//                                    "imageUrl" "isActive"
//    updateCollectionAction(_, fd)   yukaridakiler + name="id"
//    archiveCollectionAction(_, fd)  name="id"
//    listCollections()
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

export async function createCollectionAction(
  _prev: CatalogState,
  formData: FormData,
): Promise<CatalogState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = collectionSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    description: formData.get("description") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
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
    const created = await prisma.collection.create({
      data: {
        name: d.name,
        slug: d.slug ?? slugify(d.name),
        description: orNull(d.description),
        imageUrl: orNull(d.imageUrl),
        isActive: d.isActive,
      },
      select: { id: true, name: true, slug: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_CREATED",
      entityType: "Collection",
      entityId: created.id,
      newValue: created,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");
    return { status: "success", message: "Koleksiyon olusturuldu." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { status: "error", message: "Bu slug zaten kullaniliyor." };
    }
    console.error("[create-collection] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function updateCollectionAction(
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

  const parsed = collectionSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    description: formData.get("description") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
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
    const before = await prisma.collection.findUnique({
      where: { id },
      select: { name: true, slug: true, isActive: true },
    });

    if (!before) return { status: "error", message: "Koleksiyon bulunamadi." };

    const updated = await prisma.collection.update({
      where: { id },
      data: {
        name: d.name,
        slug: d.slug ?? slugify(d.name),
        description: orNull(d.description),
        imageUrl: orNull(d.imageUrl),
        isActive: d.isActive,
      },
      select: { name: true, slug: true, isActive: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_UPDATED",
      entityType: "Collection",
      entityId: id,
      oldValue: before,
      newValue: updated,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");
    return { status: "success", message: "Koleksiyon guncellendi." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { status: "error", message: "Bu slug zaten kullaniliyor." };
    }
    console.error("[update-collection] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function archiveCollectionAction(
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
    // Koleksiyon urunlerin SAHIBI degil, sadece gruplamasi.
    // Arsivlerken baglar da kaldirilir; urunler etkilenmez.
    await prisma.$transaction([
      prisma.productCollection.deleteMany({ where: { collectionId: id } }),
      prisma.collection.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      }),
    ]);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_ARCHIVED",
      entityType: "Collection",
      entityId: id,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");
    return { status: "success", message: "Koleksiyon arsivlendi." };
  } catch (error) {
    console.error("[archive-collection] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  OKUMA
// ============================================================

export async function listCollections() {
  await requireAdmin();

  return prisma.collection.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      isActive: true,
      /*
        Collection.products aslinda ProductCollection (join tablosu)
        — asil Product'a "product" alaniyla erisilir (bkz.
        koleksiyonlar/actions.ts::listHomeCardsAdmin ayni yorum).
      */
      _count: { select: { products: { where: { product: { deletedAt: null } } } } },
    },
    orderBy: { name: "asc" },
    take: 500,
  });
}