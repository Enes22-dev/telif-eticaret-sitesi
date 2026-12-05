import { prisma } from "@telif-eticaret/db";
import { verifyPassword } from "./password";
import { STEP_UP_DURATION_MS } from "./tokens";
import {
  requireSession,
  ForbiddenError,
  UnauthorizedError,
  TwoFactorRequiredError,
} from "./request";

// ============================================================
//  MADDE 12 — Step-up authentication
//
//  Kritik islemler oncesi sifre TEKRAR sorulur. Neden:
//  bir oturum calindiginda (XSS, paylasilan cihaz, calinan
//  telefon) saldirgan hesabi kalici olarak ele geciremesin.
//  Sifreyi bilmeden e-posta degistiremez, 2FA kapatamaz,
//  hesabi silemez, rol atayamaz.
//
//  Dogrulama SESSION'A baglanir, ayri bir cookie'ye degil.
//  Boylece token baska bir oturuma tasinamaz ve oturum
//  iptal edildiginde step-up da otomatik gecersiz olur.
// ============================================================

/**
 * Step-up gerektiren islemler.
 * Loglama ve hata mesajlarinda kullanilir.
 */
export type CriticalAction =
  | "EMAIL_CHANGE"
  | "PASSWORD_CHANGE"
  | "DISABLE_2FA"
  | "DELETE_ACCOUNT"
  | "DATA_EXPORT"
  | "ROLE_ASSIGN"
  | "REFUND"
  | "BULK_DELETE"
  | "SETTINGS_CHANGE";

/**
 * Sifreyi dogrular ve oturumu step-up dogrulanmis olarak isaretler.
 *
 * Basarisiz denemede stepUpAt DOKUNULMAZ; onceki gecerli bir
 * dogrulama varsa suresi bitene kadar gecerli kalir.
 */
export async function verifyStepUp(
  sessionId: string,
  userId: string,
  password: string,
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });

  if (!user) return false;

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return false;

  // updateMany: oturum bu kullaniciya ait DEGILSE hicbir sey
  // guncellenmez (MADDE 1.3 — IDOR koruması).
  await prisma.session.updateMany({
    where: { id: sessionId, userId },
    data: { stepUpAt: new Date() },
  });

  return true;
}

/**
 * Oturumda gecerli bir step-up dogrulamasi var mi?
 */
export async function hasValidStepUp(sessionId: string): Promise<boolean> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { stepUpAt: true },
  });

  if (!session?.stepUpAt) return false;

  return Date.now() - session.stepUpAt.getTime() < STEP_UP_DURATION_MS;
}

/**
 * Step-up ZORUNLU. Yoksa hata firlatir.
 *
 * Cagiran taraf bu hatayi yakalayip kullaniciyi sifre
 * dogrulama ekranina yonlendirmeli.
 *
 * isAdmin ONEMLI: musteri ve admin oturumlari AYRI cookie'lerde
 * tutulur (bkz. cookies.ts). Bu parametre olmadan requireSession()
 * hep MUSTERI cookie'sine (telif-eticaret_session) bakiyordu — admin
 * panelinden cagrildiginda (rol atama, iade, ayar degisikligi)
 * admin oturumu asla bulunamiyor, requireSession UnauthorizedError
 * firlatiyor ve kullanici az once giris yapmis olsa bile
 * "oturumunuz sona ermis" mesaji goruyordu.
 */
export async function requireStepUp(isAdmin = false): Promise<{
  sessionId: string;
  userId: string;
}> {
  const session = await requireSession(isAdmin);

  const valid = await hasValidStepUp(session.sessionId);
  if (!valid) {
    throw new StepUpRequiredError();
  }

  return { sessionId: session.sessionId, userId: session.user.id };
}

/**
 * Islem tamamlandiktan sonra step-up'i TUKETIR.
 *
 * Tek dogrulamayla arka arkaya birden fazla kritik islem
 * yapilmasin. Kullanici her kritik islem icin sifresini
 * yeniden girer.
 */
export async function consumeStepUp(sessionId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId },
    data: { stepUpAt: null },
  });
}

export class StepUpRequiredError extends Error {
  readonly status = 403;
  constructor() {
    // MADDE 21 — mesaj kullaniciya gosterilecek kadar genel.
    super("Bu islem icin sifrenizi tekrar girmeniz gerekiyor.");
    this.name = "StepUpRequiredError";
  }
}

export { ForbiddenError };

/**
 * Bilinen kimlik dogrulama/yetki hatalarini kullaniciya
 * gosterilecek dostane bir mesaja cevirir. Bilinmeyen hatalar
 * icin null doner — cagiran taraf bunu YENIDEN FIRLATMALI
 * (MADDE 21: beklenmeyen hatalar genel error boundary'ye
 * dusmeli, sessizce yutulmamali).
 *
 * NEDEN GEREKLI: requireAdmin/requireSuperAdmin/requireStepUp
 * cagiran admin action'lar bu hatalari kendi try/catch'inde
 * ele almiyordu. Oturum suresi dolunca (UnauthorizedError) veya
 * yetki yetersiz kalinca (ForbiddenError/TwoFactorRequiredError)
 * kullanici duz bir mesaj yerine "Runtime UnauthorizedError"
 * cokme ekranina dusuyordu.
 */
export function authGuardMessage(
  error: unknown,
): { message: string; needsStepUp?: boolean } | null {
  if (error instanceof StepUpRequiredError) {
    return { message: error.message, needsStepUp: true };
  }
  if (error instanceof UnauthorizedError) {
    return { message: "Oturumunuz sona ermiş. Lütfen tekrar giriş yapın." };
  }
  if (error instanceof ForbiddenError || error instanceof TwoFactorRequiredError) {
    return { message: error.message };
  }
  return null;
}