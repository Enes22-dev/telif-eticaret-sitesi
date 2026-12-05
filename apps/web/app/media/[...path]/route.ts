import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";

// ============================================================
//  MEDYA SERVISI — /media/<yol>
//
//  Panelden yuklenen gorseller ve videolar REPO DISINDA,
//  sunucu diskinde durur (STORAGE_PUBLIC_DIR). Bu route
//  onlari HTTP uzerinden sunar.
//
//  NEDEN apps/web/public DEGIL
//
//    Sunucuya "git pull" ile guncelleme cekiliyor. Yuklenen
//    dosyalar repo icinde olsaydi:
//      - her deploy'da git ile catisirlardi
//      - "git clean" veya yeni bir checkout onlari SILERDI
//      - repo her yuklemede biraz daha sisserdi
//    Repo disinda duran bir klasor deploy'lardan etkilenmez.
//
//  NEDEN BIR ROUTE (nginx yerine)
//
//    Nginx'te "location /media" tanimlarsaniz istek buraya
//    HIC gelmez; nginx dosyayi dogrudan servis eder ve daha
//    hizli olur (Range dahil). Bu route o tanim YOKKEN de
//    her seyin calismasini saglar: yerel gelistirmede, nginx
//    yeniden yapilandirilmadan once, ve yanlislikla silinirse.
//
//  VIDEO — Range destegi
//
//    <video> etiketi ilerletme/sarma icin "Range: bytes=..."
//    gonderir; buna 206 ile yanit vermezsek bazi tarayicilar
//    videoyu HIC oynatmaz. Asagida tek arali Range destekleniyor.
//
//  GUVENLIK
//
//    Bu route kullanicidan gelen bir YOL aliyor. Yol tabanli
//    her serviste asil tehlike path traversal'dir:
//
//      /media/../../../../etc/passwd
//      /media/..%2f..%2f.env
//
//    Iki katmanli koruma var: once yol parcalari elenir,
//    sonra cozulen mutlak yolun taban klasorun ICINDE
//    kaldigi dogrulanir. Ikinci kontrol tek basina yeterli
//    olurdu; ilki, hatali bir kod degisikligi ikincisini
//    bozarsa diye duruyor.
// ============================================================

/** Yuklenen dosyalarin kok klasoru. */
function publicDir(): string {
  return process.env.STORAGE_PUBLIC_DIR ?? "/var/www/telif-eticaret/media";
}

/**
 * Servis edilebilecek uzantilar.
 *
 * BEYAZ LISTE. Klasore bir sekilde .html, .js veya .svg
 * dusserse bunlar tarayicida KOD CALISTIRIR ve alan adimiz
 * uzerinden depolanmis XSS'e donusur. Yukleme akisi yalnizca
 * .webp (gorsel) ve .mp4/.webm (tanitim penceresi videosu)
 * uretiyor; buradaki liste ikinci savunma hattidir.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".avif": "image/avif",
  // Video — yalnizca tanitim penceresi (popup). Yeniden
  // kodlanmadan saklanir; gercek konteyner turu yukleme
  // aninda magic-byte ile dogrulanir (packages/core validate.ts).
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

/*
  Bir yil, immutable.

  Dosya adlari rastgele uretiliyor ve ASLA yeniden
  kullanilmiyor; ayni adres her zaman ayni icerigi dondurur.
  Bu yuzden tarayici ve CDN'in dosyayi suresiz onbelleklemesi
  guvenli — icerik degistiginde adres de degisir.

  nosniff: tarayici Content-Type'i TAHMIN ETMESIN. Olmadan,
  resim gibi gorunen ama HTML gibi ayristirilabilen bir dosya
  kendi alan adimiz uzerinde script calistirabilir.
*/
const BASE_HEADERS: Record<string, string> = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "X-Content-Type-Options": "nosniff",
};

/**
 * Yol parcalarini eler, uzantiyi beyaz listeye gore denetler
 * ve cozulen mutlak yolun taban klasorde kaldigini dogrular.
 * Gecersizse null.
 */
function resolveTarget(
  segments: string[],
): { target: string; contentType: string } | null {
  // "..", "." ve bos parcalar ATILMAZ, REDDEDILIR. Atmak
  // sessizce baska bir dosyayi servis etmeye yol acabilir;
  // reddetmek niyeti acikca bozar.
  for (const segment of segments) {
    if (
      segment === "" ||
      segment === "." ||
      segment === ".." ||
      segment.includes("\\") ||
      segment.includes("\0")
    ) {
      return null;
    }
  }

  const relative = segments.join("/");

  const extension = path.extname(relative).toLowerCase();
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) return null;

  // turbopackIgnore: Turbopack, statik olarak cozemedigi bir
  // dosya erisimi gordugunde "guvenli olsun" diye TUM projeyi
  // cikti izlemesine dahil eder (public klasoru dahil) ve
  // derleme ciktisi gereksiz yere sisser. Buradaki yol KASITLI
  // olarak proje disindadir; izlemeye dahil edilecek bir sey yok.
  const base = path.resolve(/* turbopackIgnore: true */ publicDir());
  const target = path.resolve(base, relative);

  if (target !== base && !target.startsWith(base + path.sep)) {
    return null;
  }

  return { target, contentType };
}

/** Hedef dosyanin boyutunu doner; yoksa veya dosya degilse null. */
async function fileSize(target: string): Promise<number | null> {
  try {
    const info = await stat(/* turbopackIgnore: true */ target);
    return info.isFile() ? info.size : null;
  } catch {
    return null;
  }
}

export async function HEAD(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await params;

  const resolved = resolveTarget(segments);
  if (!resolved) return new Response(null, { status: 404 });

  const size = await fileSize(resolved.target);
  if (size === null) return new Response(null, { status: 404 });

  return new Response(null, {
    headers: {
      ...BASE_HEADERS,
      "Content-Type": resolved.contentType,
      "Content-Length": String(size),
      "Accept-Ranges": "bytes",
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await params;

  const resolved = resolveTarget(segments);
  if (!resolved) return new Response("Bulunamadı.", { status: 404 });

  const { target, contentType } = resolved;

  const total = await fileSize(target);
  if (total === null) return new Response("Bulunamadı.", { status: 404 });

  // ---------- Range istegi (video sarma/ilerletme) ----------
  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());

    // Coklu arali ("bytes=0-99,200-299") desteklenmiyor —
    // pratikte <video> tarafindan kullanilmaz.
    if (!match || (match[1] === "" && match[2] === "")) {
      return new Response("Geçersiz aralık.", {
        status: 416,
        headers: { "Content-Range": `bytes */${total}` },
      });
    }

    let start: number;
    let end: number;

    if (match[1] === "") {
      // "bytes=-500" → son 500 bayt
      const suffix = Number(match[2]);
      start = Math.max(0, total - suffix);
      end = total - 1;
    } else {
      start = Number(match[1]);
      end = match[2] === "" ? total - 1 : Number(match[2]);
    }

    // Uc bayt istenirse sinira cek.
    if (end > total - 1) end = total - 1;

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start > end ||
      start < 0
    ) {
      return new Response("Aralık karşılanamıyor.", {
        status: 416,
        headers: { "Content-Range": `bytes */${total}` },
      });
    }

    const partial = Readable.toWeb(
      createReadStream(/* turbopackIgnore: true */ target, { start, end }),
    ) as unknown as ReadableStream;

    return new Response(partial, {
      status: 206,
      headers: {
        ...BASE_HEADERS,
        "Content-Type": contentType,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Accept-Ranges": "bytes",
      },
    });
  }

  const stream = Readable.toWeb(
    createReadStream(/* turbopackIgnore: true */ target),
  ) as unknown as ReadableStream;

  return new Response(stream, {
    headers: {
      ...BASE_HEADERS,
      "Content-Type": contentType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
    },
  });
}
