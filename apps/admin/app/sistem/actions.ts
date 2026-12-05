"use server";

import sharp from "sharp";
import { requireAdmin } from "@telif-eticaret/core";

// ============================================================
//  GORSEL DONUSTURUCU — PNG/JPG → WEBP
//
//  Yonetim panelinden herhangi bir gorseli WebP'ye cevirir.
//  Amaç: sayfa yukleme hizini artirmak. WebP, ayni gorsel
//  kalitesinde PNG/JPG'den genelde %25-50 daha kucuk.
//
//  MADDE 16.3 — Dosya boyutu ve turu sunucuda dogrulanir.
//  Istemci tarafi kontrol guvenlik degil, sadece UX'tir.
// ============================================================

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/gif"];

export type ConvertState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | {
      status: "success";
      message: string;
      dataUrl: string;
      originalSize: number;
      newSize: number;
      filename: string;
    };

export async function convertToWebpAction(
  _prev: ConvertState,
  formData: FormData,
): Promise<ConvertState> {
  await requireAdmin();

  const file = formData.get("file");

  if (!(file instanceof File)) {
    return { status: "error", message: "Dosya seçilmedi." };
  }

  if (file.size === 0) {
    return { status: "error", message: "Dosya boş." };
  }

  if (file.size > MAX_FILE_SIZE) {
    return {
      status: "error",
      message: "Dosya çok büyük. En fazla 15 MB olabilir.",
    };
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return {
      status: "error",
      message: "Yalnızca PNG, JPG veya GIF dosyaları desteklenir.",
    };
  }

  const quality = Number(formData.get("quality") ?? 85);
  const maxWidth = Number(formData.get("maxWidth") ?? 0);

  try {
    const buffer = Buffer.from(await file.arrayBuffer());

    /*
      MADDE 16.3 — Dosya icerigi GERCEKTEN goruldugu gibi mi?

      MIME type tarayicinin beyanidir, sahtelenebilir. sharp
      dosyayi gercekten decode etmeye calisir; bozuk veya
      gizlenmis bir dosya burada hata firlatir ve reddedilir.
    */
    let pipeline = sharp(buffer, { failOn: "error" });

    if (maxWidth > 0 && maxWidth <= 4000) {
      pipeline = pipeline.resize({
        width: maxWidth,
        withoutEnlargement: true, // kucuk gorseli buyutme
      });
    }

    const output = await pipeline
      .webp({ quality: Math.min(100, Math.max(1, quality)) })
      .toBuffer();

    const originalName = file.name.replace(/\.[^.]+$/, "");
    const safeName = originalName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);

    const dataUrl = `data:image/webp;base64,${output.toString("base64")}`;

    return {
      status: "success",
      message: "Dönüştürme tamamlandı.",
      dataUrl,
      originalSize: file.size,
      newSize: output.length,
      filename: `${safeName || "gorsel"}.webp`,
    };
  } catch (error) {
    console.error("[convert-webp] Hata:", error);
    return {
      status: "error",
      message: "Dosya işlenemedi. Geçerli bir görsel olduğundan emin olun.",
    };
  }
}