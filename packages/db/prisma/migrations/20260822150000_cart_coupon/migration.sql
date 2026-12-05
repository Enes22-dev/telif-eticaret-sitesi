ALTER TABLE "Cart" ADD COLUMN "couponId" TEXT;
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_couponId_fkey"
  FOREIGN KEY ("couponId") REFERENCES "Coupon"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Cart_couponId_idx" ON "Cart"("couponId");