import { prisma } from "@telif-eticaret/db";
import type { SecurityEventType } from "@telif-eticaret/db";

// ============================================================
//  MADDE 5.2 — Guvenlik olay logu
//
//  ASLA loglanmayacaklar (Madde 5.3):
//  sifre, hash, JWT/session token, kart bilgisi, iyzico secret,
//  sifirlama/dogrulama token'i, 2FA kodu, diger tum secret'lar.
// ============================================================

type LogInput = {
  type: SecurityEventType;
  userId?: string | null;
  email?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  detail?: string | null;
};

/**
 * Hassas veri kacagina karsi son savunma hatti.
 *
 * Bir gelistirici yanlislikla token veya sifre iceren bir metni
 * detail alanina verirse, kayit DB'ye girmeden temizlenir.
 * Bu bir gerekce degil dikkatsizlige karsi agdir — asil kural
 * yine "hassas veriyi hic gondermemek"tir.
 */
const SENSITIVE_PATTERNS: RegExp[] = [
  /\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, // bcrypt hash
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, // JWT
  /\bsb_secret_[A-Za-z0-9_-]+/g, // Supabase secret
  /\b[A-Fa-f0-9]{64}\b/g, // SHA-256 (token hash)
  /\b(?:\d[ -]?){13,19}\b/g, // kart numarasi
  /\b(sifre|password|token|secret|apikey|api_key)\s*[:=]\s*\S+/gi,
];

function scrub(text: string | null | undefined): string | null {
  if (!text) return null;

  let out = text;
  for (const pattern of SENSITIVE_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }

  // Asiri uzun metin DB'yi sisirmesin.
  return out.slice(0, 1000);
}

/**
 * Guvenlik olayi kaydeder.
 *
 * Hata YUTULUR: loglama basarisiz olsa bile asil islem devam
 * etmelidir. Log yazamadigi icin girisi engellemek, saldirgana
 * "log servisini dusur, sistemi kilitle" firsati verir.
 */
export async function logSecurityEvent(input: LogInput): Promise<void> {
  try {
    await prisma.securityEvent.create({
      data: {
        type: input.type,
        userId: input.userId ?? null,
        email: input.email?.slice(0, 255) ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 512) ?? null,
        detail: scrub(input.detail),
      },
    });
  } catch (error) {
    console.error("[security-event] Kayit basarisiz:", error);
  }
}

// ============================================================
//  MADDE 5.1 — Admin audit log (append-only)
// ============================================================

type AuditInput = {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue?: unknown;
  newValue?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
};

/**
 * Audit log kayitlarinda da hassas alanlari temizler.
 * Ornek: admin bir kullanicinin kaydini duzenlerse
 * passwordHash alani oldValue icine girmemelidir.
 */
const FORBIDDEN_KEYS = new Set([
  "passwordHash",
  "password",
  "tokenHash",
  "twoFactorSecret",
  "twoFactorBackupCodes",
  "cardNumber",
  "cvv",
]);

function scrubObject(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;

  if (Array.isArray(value)) return value.map(scrubObject);

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = FORBIDDEN_KEYS.has(key) ? "[REDACTED]" : scrubObject(val);
  }
  return out;
}

/**
 * Admin islemini kaydeder.
 *
 * Bu kayit DB trigger'i ile korunuyor: yazildiktan sonra
 * UPDATE ve DELETE engellenir. Admin kendi izini silemez.
 */
export async function logAuditEvent(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        oldValue: scrubObject(input.oldValue) as never,
        newValue: scrubObject(input.newValue) as never,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 512) ?? null,
      },
    });
  } catch (error) {
    console.error("[audit-log] Kayit basarisiz:", error);
  }
}