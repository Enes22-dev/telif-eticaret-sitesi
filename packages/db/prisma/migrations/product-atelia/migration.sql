CREATE TYPE "AtelierPart" AS ENUM ('SISE', 'LULE', 'MARPUC', 'SER');

ALTER TABLE "Product" ADD COLUMN "atelierPart" "AtelierPart";
ALTER TABLE "Product" ADD COLUMN "atelierOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "Product_atelierPart_atelierOrder_idx"
  ON "Product"("atelierPart", "atelierOrder");