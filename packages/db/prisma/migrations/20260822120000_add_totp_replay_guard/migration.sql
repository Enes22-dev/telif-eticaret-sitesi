-- MADDE 3: TOTP replay koruması.
-- Kullanilan son TOTP adimi; ayni kod 30 saniyelik
-- pencerede ikinci kez kullanilamaz.
ALTER TABLE "User" ADD COLUMN "twoFactorLastUsedStep" INTEGER;
ALTER TABLE "Session" ADD COLUMN "stepUpAt" TIMESTAMP(3);