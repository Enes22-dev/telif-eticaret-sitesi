CREATE TABLE "CollectionSlide" (
  "id"           TEXT NOT NULL,
  "collectionId" TEXT NOT NULL,
  "title"        TEXT NOT NULL,
  "tagline"      TEXT,
  "description"  TEXT,
  "imageUrl"     TEXT NOT NULL,
  "ctaLabel"     TEXT,
  "ctaHref"      TEXT,
  "sortOrder"    INTEGER NOT NULL DEFAULT 0,
  "isActive"     BOOLEAN NOT NULL DEFAULT true,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CollectionSlide_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CollectionSlide" ADD CONSTRAINT "CollectionSlide_collectionId_fkey"
  FOREIGN KEY ("collectionId") REFERENCES "Collection"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "CollectionSlide_collectionId_sortOrder_idx"
  ON "CollectionSlide"("collectionId", "sortOrder");

ALTER TABLE "CollectionSlide" ENABLE ROW LEVEL SECURITY;