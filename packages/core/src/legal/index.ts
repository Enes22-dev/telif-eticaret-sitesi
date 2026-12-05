// ============================================================
//  YASAL METINLER — ISTEMCI GUVENLI GIRIS NOKTASI
//
//  @telif-eticaret/core/legal: prisma IMPORT ETMEZ. Panelin onizleme
//  bileseni (istemci) buradan ayristiriciyi ve varsayilan
//  metinleri alir. Veritabani sorgulari queries.ts'te.
// ============================================================

import type { LegalLocale, LegalSlug } from "./registry";
import { KVKK_DEFAULT } from "./defaults/kvkk";
import { GIZLILIK_DEFAULT } from "./defaults/gizlilik";
import { MESAFELI_SATIS_DEFAULT } from "./defaults/mesafeli-satis";
import { CEREZ_DEFAULT } from "./defaults/cerez";

export * from "./registry";
export * from "./markdown";

export const LEGAL_DEFAULTS: Record<LegalSlug, Record<LegalLocale, string>> = {
  kvkk: KVKK_DEFAULT,
  gizlilik: GIZLILIK_DEFAULT,
  "mesafeli-satis-sozlesmesi": MESAFELI_SATIS_DEFAULT,
  "cerez-politikasi": CEREZ_DEFAULT,
};
