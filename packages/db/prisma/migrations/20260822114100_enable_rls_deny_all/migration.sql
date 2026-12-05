-- This is an empty migration.-- ============================================================
--  MADDE 1.10 / MADDE 8 — RLS ikinci koruma katmani
--
--  Supabase, public semasindaki tablolari Data API (PostgREST)
--  uzerinden disariya acar. Publishable/anon anahtari tarayicida
--  gorunur oldugu icin, RLS kapaliyken bu tablolar herkese aciktir.
--
--  Supabase Auth KULLANMIYORUZ (Madde 12 — kendi session
--  implementasyonumuz var). Bu yuzden politika tanimlamiyoruz:
--  RLS acik + politika yok = Data API uzerinden ERISIM YOK.
--
--  Prisma etkilenmez: tablolarin sahibi olan "postgres" rolu
--  RLS'i bypass eder (FORCE ROW LEVEL SECURITY kullanmiyoruz).
-- ============================================================

ALTER TABLE "User"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VerificationToken"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailChangeRequest"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DataExportRequest"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Address"             ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Category"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Brand"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Collection"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductCollection"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductVariant"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductImage"        ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Cart"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CartItem"            ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Order"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderEvent"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Refund"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockReservation"    ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Coupon"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CouponUsage"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Favorite"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BackInStockAlert"    ENABLE ROW LEVEL SECURITY;

ALTER TABLE "AuditLog"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SecurityEvent"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SiteSetting"         ENABLE ROW LEVEL SECURITY;

-- ============================================================
--  Ek katman: anon ve authenticated rollerinden yetkileri geri al.
--  RLS'e ek olarak GRANT seviyesinde de kapatiyoruz.
--  Tek bir yanlis politika yazilsa bile bu katman devrede kalir.
-- ============================================================

REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- ============================================================
--  MADDE 5.1 — AuditLog ve SecurityEvent append-only
--
--  Uygulama katmaninda "update etme" demek yeterli degildir.
--  Bir kod hatasi, ele gecirilmis admin oturumu veya dogrudan
--  DB erisimi loglari silebilir. Trigger bunu DB seviyesinde
--  imkansiz kilar: log yazilir, bir daha degistirilemez.
-- ============================================================

CREATE OR REPLACE FUNCTION prevent_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION
    'Append-only tablo: % uzerinde % islemi engellendi.',
    TG_TABLE_NAME, TG_OP;
END;
$$;

-- AuditLog
CREATE TRIGGER audit_log_no_update
  BEFORE UPDATE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION prevent_log_mutation();

CREATE TRIGGER audit_log_no_delete
  BEFORE DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION prevent_log_mutation();

-- SecurityEvent
CREATE TRIGGER security_event_no_update
  BEFORE UPDATE ON "SecurityEvent"
  FOR EACH ROW EXECUTE FUNCTION prevent_log_mutation();

CREATE TRIGGER security_event_no_delete
  BEFORE DELETE ON "SecurityEvent"
  FOR EACH ROW EXECUTE FUNCTION prevent_log_mutation();