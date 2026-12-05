-- Ana sayfa kart yonetimi
ALTER TABLE "Collection" ADD COLUMN "showOnHome" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Collection" ADD COLUMN "homeOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Collection" ADD COLUMN "cardImageUrl" TEXT;
ALTER TABLE "Collection" ADD COLUMN "customHref" TEXT;

CREATE INDEX "Collection_showOnHome_homeOrder_idx"
  ON "Collection"("showOnHome", "homeOrder");

-- Urun satis durumu
CREATE TYPE "ProductAvailability" AS ENUM (
  'IN_STOCK', 'OUT_OF_STOCK', 'UNAVAILABLE', 'SPECIAL_ORDER'
);

ALTER TABLE "Product"
  ADD COLUMN "availability" "ProductAvailability" NOT NULL DEFAULT 'IN_STOCK';

CREATE INDEX "Product_availability_idx" ON "Product"("availability");