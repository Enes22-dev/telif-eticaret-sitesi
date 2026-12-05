-- ============================================================
--  TANITIM PENCERESI (POPUP)
--
--  Ana sayfada gosterilen, tamamen yonetim panelinden kontrol
--  edilen bir acilir pencere.
--
--  Mevcut veri KORUNUR: bu migration yalnizca yeni bir enum ve
--  yeni bir tablo ekler. Hicbir mevcut tabloya veya kolona
--  dokunulmaz.
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PopupMediaType') THEN
    CREATE TYPE "PopupMediaType" AS ENUM ('IMAGE', 'VIDEO');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Popup" (
  "id"               TEXT NOT NULL,
  "title"            TEXT NOT NULL,
  "description"      TEXT,
  "mediaUrl"         TEXT NOT NULL,
  "mediaType"        "PopupMediaType" NOT NULL DEFAULT 'IMAGE',
  "linkUrl"          TEXT,
  "buttonLabel"      TEXT,
  "buttonUrl"        TEXT,
  "delaySeconds"     INTEGER NOT NULL DEFAULT 3,
  "autoCloseSeconds" INTEGER NOT NULL DEFAULT 0,
  "isActive"         BOOLEAN NOT NULL DEFAULT false,
  "startsAt"         TIMESTAMP(3),
  "endsAt"           TIMESTAMP(3),
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Popup_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Popup_isActive_startsAt_endsAt_idx"
  ON "Popup"("isActive", "startsAt", "endsAt");

-- ============================================================
--  MADDE 1.10 — RLS ikinci koruma katmani
--
--  Supabase Data API tablolari disariya acar. Politika
--  tanimlanmadan RLS acmak = anon anahtarla ERISIM YOK.
--  Prisma etkilenmez (tablo sahibi rol RLS'i bypass eder).
-- ============================================================
ALTER TABLE "Popup" ENABLE ROW LEVEL SECURITY;
