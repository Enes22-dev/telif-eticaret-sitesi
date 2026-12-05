"use server";

import {
  requireAdmin,
  verifyStepUp,
  hasValidStepUp,
  authGuardMessage,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  logSecurityEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ADMIN STEP-UP DOGRULAMA — MADDE 12
//
//  Kritik islemler oncesi sifre tekrar sorulur:
//    - Rol atama
//    - Iade islemleri
//    - Toplu silme
//    - Ayar degisikligi
//
//  ARAYUZ SOZLESMESI:
//    adminStepUpAction(_, fd)   → name="password"
//    checkStepUpStatus()        → boolean, ekran gostermeden once
// ============================================================

export type StepUpState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

export async function adminStepUpAction(
  _prev: StepUpState,
  formData: FormData,
): Promise<StepUpState> {
  let session: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    session = await requireAdmin();
  } catch (error) {
    const friendly = authGuardMessage(error);
    if (friendly) return { status: "error", message: friendly.message };
    throw error;
  }

  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Oturum ele gecirilmis olabilir; sifreyi kaba kuvvetle
  // bulmasina izin vermeyiz. Admin icin ayri anahtar.
  const rl = await checkRateLimit("login", `adminstepup:${session.user.id}`);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "admin-stepup",
    });
    return {
      status: "error",
      message: "Cok fazla deneme yapildi. Lutfen bir sure sonra tekrar deneyin.",
    };
  }

  const password = String(formData.get("password") ?? "");

  const ok = await verifyStepUp(session.sessionId, session.user.id, password);

  if (!ok) {
    // Bu olay onemlidir: yonetim panelinde sifre hatasi,
    // oturumun ele gecirilmis olabilecegine isaret eder.
    await logSecurityEvent({
      type: "UNAUTHORIZED_ACCESS",
      userId: session.user.id,
      email: session.user.email,
      ipAddress: ip,
      userAgent,
      detail: "Admin step-up dogrulamasi basarisiz",
    });
    return { status: "error", message: "Sifreniz hatali." };
  }

  return { status: "success", message: "Dogrulandi." };
}

/**
 * Sayfa yuklenirken cagrilir: sifre ekranini gostermek
 * gerekli mi, yoksa gecerli bir dogrulama var mi?
 */
export async function checkStepUpStatus(): Promise<boolean> {
  const session = await requireAdmin();
  return hasValidStepUp(session.sessionId);
}