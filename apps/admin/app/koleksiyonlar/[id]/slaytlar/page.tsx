import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@telif-eticaret/db";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listSlides } from "./slide-actions";
import { SlideManager } from "./slide-manager";

// ============================================================
//  KOLEKSIYON HERO SLAYTLARI
//
//  /koleksiyonlar/[id]/slaytlar
// ============================================================

export const metadata: Metadata = { title: "Hero slaytları" };

export default async function SlidesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await guardAdminPage();

  const { id } = await params;

  const collection = await prisma.collection.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, name: true, slug: true },
  });

  if (!collection) notFound();

  const slides = await listSlides(collection.id);

  return (
    <AdminShell>
      <div className="flex flex-col gap-4">
        <div>
          <Link href="/koleksiyonlar" className="link">
            ← Koleksiyonlar
          </Link>

          <h1 className="mt-2 text-base" style={{ color: "var(--color-text)" }}>
            {collection.name} — Hero slaytları
          </h1>
          <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
            Bu koleksiyonun ana sayfasındaki kaydırıcıda gösterilecek görseller
            ve metinler.
          </p>
        </div>

        <SlideManager
          collectionId={collection.id}
          collectionName={collection.name}
          initialSlides={slides}
        />
      </div>
    </AdminShell>
  );
}