"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@telif-eticaret/db";
import {
  suspendUserAction,
  unsuspendUserAction,
  unlockUserAction,
  assignRoleAction,
  type AdminActionState,
} from "./actions";
import { adminStepUpAction, type StepUpState } from "@/app/guvenlik/actions";

// ============================================================
//  KULLANICI ISLEMLERI (Madde 36 / Madde 10.1)
//
//  GUvenlik (Madde 12.2 — Step-up):
//   - assignRoleAction SUPER_ADMIN + requireStepUp gerekir.
//     needsStepUp donerse sifre alani acilir.
//   - suspend/unsuspend/unlock -> requireAdmin.
//   - Her action server tarafinda Zod + yetki kontrolu.
//   - Kendine rol atama / kendini askiya alma engellenir
//     (backend'de kontrol var).
//
//  DUZELTME — sifre alani daha once GORUNUYORDU ama HICBIR YERE
//  BAGLI DEGILDI: assignRoleAction formData'dan "password"
//  okumuyor, adminStepUpAction (guvenlik/actions.ts) ise hic
//  cagrilmiyordu. Sonuc: requireStepUp() her seferinde ayni
//  hatayi firlatiyor, rol atama SONSUZ DONGUYE giriyordu — "rol
//  ata deyince hep hata aliyorum" sikayeti buradan geliyordu.
//  Simdi sifre once adminStepUpAction'a gidiyor, basarili olunca
//  asil rol formu OTOMATIK gonderiliyor.
// ============================================================

type User = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isSuspended: boolean;
  twoFactorEnabled: boolean;
};

export function UserActions({ user, currentRole }: { user: User; currentRole: string }) {
  const router = useRouter();

  const [suspendState, suspendAction, suspendPending] = useActionState<
    AdminActionState,
    FormData
  >(suspendUserAction, { status: "idle" });

  const [unsuspendState, unsuspendAction, unsuspendPending] = useActionState<
    AdminActionState,
    FormData
  >(unsuspendUserAction, { status: "idle" });

  const [unlockState, unlockAction, unlockPending] = useActionState<
    AdminActionState,
    FormData
  >(unlockUserAction, { status: "idle" });

  const [roleState, roleAction, rolePending] = useActionState<
    AdminActionState,
    FormData
  >(assignRoleAction, { status: "idle" });

  const [stepUpState, stepUpAction, stepUpPending] = useActionState<
    StepUpState,
    FormData
  >(adminStepUpAction, { status: "idle" });

  const [role, setRole] = useState<Role>(user.role);
  const [needsPw, setNeedsPw] = useState(false);
  const roleFormRef = useRef<HTMLFormElement>(null);

  function refresh(state: AdminActionState) {
    if (state.status === "success") router.refresh();
  }

  // roleState sunucudan DONDUKTEN SONRA calisir (onSubmit'in
  // aksine — o, submit ANINDA henuz eskimis state'i okuyordu).
  // setTimeout: ayni dosyadaki DeleteSection deseniyle tutarli —
  // setState'i effect govdesinden bir tik disari cikarir.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (roleState.status === "error" && roleState.needsStepUp) {
        setNeedsPw(true);
      }
      if (roleState.status === "success") {
        setNeedsPw(false);
        router.refresh();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [roleState, router]);

  // Sifre dogrulandi: asil rol atama formunu simdi gonder.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (stepUpState.status === "success") {
        setNeedsPw(false);
        roleFormRef.current?.requestSubmit();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [stepUpState]);

  const canRole = currentRole === "SUPER_ADMIN" && user.id !== undefined;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={user.id} />

      {user.isSuspended ? (
        <form action={unsuspendAction} onSubmit={() => setTimeout(() => refresh(unsuspendState), 0)}>
          <button type="submit" className="btn btn--ghost btn--sm" disabled={unsuspendPending}>
            {unsuspendPending ? "…" : "Askıdan al"}
          </button>
        </form>
      ) : (
        <form action={suspendAction} onSubmit={() => setTimeout(() => refresh(suspendState), 0)} className="contents">
          <input type="hidden" name="userId" value={user.id} />
          <input type="hidden" name="reason" value="Yönetici kararı" />
          <button
            type="submit"
            className="btn btn--danger btn--sm"
            disabled={suspendPending}
            onClick={(e) => {
              const r = prompt("Askıya alma nedeni (en az 3 karakter):", "Yönetici kararı");
              if (!r || r.length < 3) {
                e.preventDefault();
                return;
              }
              // hidden reason'i guncelle
              const f = (e.currentTarget as HTMLButtonElement).form;
              if (f) {
                const inp = f.querySelector('input[name="reason"]') as HTMLInputElement | null;
                if (inp) inp.value = r;
              }
            }}
          >
            {suspendPending ? "…" : "Askıya al"}
          </button>
        </form>
      )}

      <form action={unlockAction} onSubmit={() => setTimeout(() => refresh(unlockState), 0)}>
        <input type="hidden" name="userId" value={user.id} />
        <button type="submit" className="btn btn--ghost btn--sm" disabled={unlockPending}>
          {unlockPending ? "…" : "Kilidi aç"}
        </button>
      </form>

      {canRole && (
        <>
          {/*
            Bu form HER ZAMAN DOM'da kalir (sifre adimi sirasinda
            da) — secili rol boylece kaybolmaz. requestSubmit()
            ile JS'den de gonderilebilmesi icin ref tasiyor.
          */}
          <form action={roleAction} ref={roleFormRef} className="contents">
            <input type="hidden" name="userId" value={user.id} />
            {/*
              DEGER = Prisma Role enum'u (USER/ADMIN/SUPER_ADMIN).
              Daha once "Musteri" secenegi value="CUSTOMER" tasiyordu
              — boyle bir rol YOK (bkz. packages/db/prisma/schema.prisma).
              roleSchema bunu reddediyor ("Gecersiz rol"), ayrica
              defaultValue={user.role} hicbir <option> ile eslesmiyordu.
              Sonuc: musteri rolune donus HER ZAMAN hata veriyordu.
            */}
            <select
              name="role"
              className="select btn--sm"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              disabled={needsPw}
            >
              <option value="USER">Müşteri</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Süper admin</option>
            </select>

            {!needsPw && (
              <button type="submit" className="btn btn--gold btn--sm" disabled={rolePending}>
                {rolePending ? "…" : "Rol ata"}
              </button>
            )}
          </form>

          {/*
            SIFRE ADIMI — assignRoleAction "needsStepUp" donerse
            acilir. Once buradan adminStepUpAction'a gider; o
            basarili olunca yukaridaki rol formu OTOMATIK
            gonderilir (bkz. useEffect). Onceki halde bu sifre
            hicbir action'a baglanmiyordu, dogrulama asla
            gerceklesmiyor ve rol atama surekli ayni hatayi
            veriyordu.
          */}
          {needsPw && (
            <form action={stepUpAction} className="contents">
              <input
                type="password"
                name="password"
                className="input"
                style={{ width: "9rem" }}
                placeholder="Şifre (step-up)"
                autoComplete="current-password"
                required
              />
              <button type="submit" className="btn btn--gold btn--sm" disabled={stepUpPending}>
                {stepUpPending ? "…" : "Doğrula"}
              </button>
            </form>
          )}

          {roleState.status === "error" && !roleState.needsStepUp && (
            <span className="error text-xs">{roleState.message}</span>
          )}
          {stepUpState.status === "error" && (
            <span className="error text-xs">{stepUpState.message}</span>
          )}
        </>
      )}
    </div>
  );
}
