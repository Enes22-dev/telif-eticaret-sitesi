import { verifySignedPath, readPrivateFile } from "@telif-eticaret/core";

// ============================================================
//  GIZLI DOSYA SERVISI — /api/dosya
//
//  storage/local.ts -> signedUrl() bu adresi uretiyordu ama
//  route hic YAZILMAMISTI: "Verilerimi indir" (MADDE 15.1)
//  baglantisina tiklayan kullanici Next.js'in 404 sayfasini
//  (HTML) indiriyordu. Bu route eksigi tamamliyor.
//
//  Yalnizca STORAGE_DRIVER=local iken kullanilir. Supabase
//  surucusu kendi imzali adresini dondurur, bu route'a hic
//  ugramaz (bkz. packages/core/src/storage/index.ts).
//
//  GUVENLIK — imza + son kullanma zamani HMAC ile dogrulanir
//  (verifySignedPath). Yol kullanicidan gelse bile
//  readPrivateFile private klasorun disina cikamaz
//  (resolveSafe, storage/local.ts).
// ============================================================

function contentTypeFor(filePath: string): string {
  if (filePath.endsWith(".txt")) return "text/plain; charset=utf-8";
  if (filePath.endsWith(".json")) return "application/json";
  if (filePath.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}

// Bu rota dilsizdir (/api, proxy dil basligi yazmaz); baglanti
// e-postadan acildigi icin musterinin dili bilinmez. Mesaj dort
// dilde birlikte, duz metin ve acik karakter kumesiyle doner.
const EXPIRED_MESSAGE = [
  "Bağlantının süresi dolmuş veya geçersiz.",
  "This link has expired or is invalid.",
  "Срок действия ссылки истёк или она недействительна.",
  "انتهت صلاحية الرابط أو أنه غير صالح.",
].join("\n");

const NOT_FOUND_MESSAGE = [
  "Dosya bulunamadı.",
  "File not found.",
  "Файл не найден.",
  "الملف غير موجود.",
].join("\n");

function textResponse(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const p = searchParams.get("p");
  const e = searchParams.get("e");
  const s = searchParams.get("s");

  if (!p || !e || !s || !verifySignedPath(p, e, s)) {
    return textResponse(EXPIRED_MESSAGE, 404);
  }

  let data: Buffer;
  try {
    data = await readPrivateFile(p);
  } catch {
    return textResponse(NOT_FOUND_MESSAGE, 404);
  }

  const filename = p.split("/").pop() ?? "dosya";

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": contentTypeFor(p),
      // "attachment": tarayici dosyayi ACMAYA CALISMAZ, indirir.
      // Once burada 404 donuyordu; oyle bir HTML'i tarayici
      // "download" niteligi nedeniyle .html olarak kaydediyordu.
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(data.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
