import { redirect } from "next/navigation";
import {
  getSession,
  requireAdmin,
  requireSuperAdmin,
  UnauthorizedError,
  ForbiddenError,
  TwoFactorRequiredError,
  type ValidSession,
} from "@telif-eticaret/core";

// ============================================================
//  ADMIN SAYFA KORUMASI — MADDE 8 / MADDE 10
//
//  ONEMLI: Bu yardimcilar SAYFA seviyesinde calisir ve
//  kullaniciyi dogru ekrana yonlendirmek icindir.
//
//  Gercek koruma her server action ve her veri erisiminde
//  AYRICA yapilir. Sayfa korumasi tek basina yeterli SAYILMAZ:
//  bir action dogrudan cagrilabilir, sayfa render'i atlanabilir.
// ============================================================

/**
 * Admin sayfalari icin zorunlu kontrol.
 *
 * Uc durumu ayirir:
 *   - Oturum yok        → /giris
 *   - 2FA kurulu degil  → /guvenlik/iki-adimli-kurulum
 *   - Yetki yok         → /giris (oturum da iptal edilir)
 */
export async function guardAdminPage(): Promise<ValidSession> {
  try {
    return await requireAdmin();
  } catch (error) {
    if (error instanceof TwoFactorRequiredError) {
      // Oturum gecerli ama 2FA kurulmamis.
      // Kullanici yalnizca kurulum ekranina erisebilir.
      redirect("/guvenlik/iki-adimli-kurulum");
    }

    if (error instanceof UnauthorizedError) {
      redirect("/giris");
    }

    if (error instanceof ForbiddenError) {
      // Oturum var ama rol yetersiz. Rol bekleyen oturum
      // sirasinda dusurulmus olabilir (super admin geri almis).
      redirect("/giris");
    }

    throw error;
  }
}

/** Yalnizca super admin'e acik sayfalar (rol atama vb.). */
export async function guardSuperAdminPage(): Promise<ValidSession> {
  try {
    return await requireSuperAdmin();
  } catch (error) {
    if (error instanceof TwoFactorRequiredError) {
      redirect("/guvenlik/iki-adimli-kurulum");
    }
    if (error instanceof UnauthorizedError) {
      redirect("/giris");
    }
    if (error instanceof ForbiddenError) {
      // Admin ama super admin degil: yetkisiz oldugunu
      // soylemek yerine panele geri gonderiyoruz.
      redirect("/");
    }
    throw error;
  }
}

/**
 * 2FA kurulum sayfasi icin: oturum gerekli ama 2FA gerekli DEGIL.
 *
 * Ayrica rol kontrolu yapiyoruz — normal kullanici admin
 * uygulamasinin kurulum ekranina da giremesin.
 */
export async function guardSetupPage(): Promise<ValidSession> {
  const session = await getSession(true);

  if (!session) redirect("/giris");

  if (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN") {
    redirect("/giris");
  }

  // 2FA zaten kuruluysa kurulum ekraninda isi yok.
  if (session.user.twoFactorEnabled) redirect("/");

  return session;
}

/**
 * Giris sayfasi icin: zaten girmis kullaniciyi panele gonder.
 */
export async function redirectIfAuthenticated(): Promise<void> {
  const session = await getSession(true);
  if (session && session.user.twoFactorEnabled) {
    redirect("/");
  }
}