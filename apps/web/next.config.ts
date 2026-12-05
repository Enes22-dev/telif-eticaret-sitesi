import { config } from "dotenv";
import path from "node:path";
import type { NextConfig } from "next";

// .env monorepo KOKUNDE duruyor, bu uygulama apps/web icinde.
// Tek kaynak ilkesi (Madde 14.3): secret'lar tek dosyada tutulur,
// her uygulamaya kopyalanmaz — kopya sayisi arttikca sizma riski artar.
config({ path: path.resolve(process.cwd(), "../../.env") });

// ============================================================
//  GORSEL KAYNAKLARI — next/image icin izinli adresler
//
//  Panelden yuklenen gorseller MUTLAK bir adresle saklanir
//  (ornegin https://telif-eticaret-sitesi.example/media/... ). Mutlak adres
//  zorunlu: yonetim paneli ayri bir port/alan adinda calisiyor
//  ve goreli bir yol orada kirik gorunurdu.
//
//  next/image mutlak adresi "uzak goruntu" sayar ve host
//  ACIKCA IZIN VERILMEDIKCE reddeder. Bu dogru bir varsayilan:
//  aksi halde sunucumuz herhangi bir adresteki gorseli indirip
//  yeniden sunan acik bir proxy'ye donusurdu.
//
//  Liste ELLE YAZILMAZ, ortam degiskeninden turetilir. Sabit
//  yazilsaydi yerelde calisip uretimde (ya da tersi) sessizce
//  kirilirdi — alan adi iki ortamda farkli.
// ============================================================

type RemotePattern = {
  protocol: "http" | "https";
  hostname: string;
  port?: string;
  pathname: string;
};

function mediaPatterns(): RemotePattern[] {
  const patterns: RemotePattern[] = [];
  const seen = new Set<string>();

  function add(raw: string | undefined, pathname: string) {
    if (!raw) return;

    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      // Goreli adres ("/media"): ayni kaynaktan servis edilir,
      // next/image icin izin gerekmez.
      return;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    const key = `${url.protocol}//${url.host}${pathname}`;
    if (seen.has(key)) return;
    seen.add(key);

    patterns.push({
      protocol: url.protocol === "https:" ? "https" : "http",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname,
    });
  }

  // 1. Kendi medya alanimiz. Yol da sinirlanir: yalnizca
  //    medya klasoru optimize edilir, host'un tamami degil.
  const media = process.env.NEXT_PUBLIC_MEDIA_URL;
  if (media) {
    try {
      const base = new URL(media).pathname.replace(/\/+$/, "");
      add(media, `${base}/**`);
    } catch {
      // goreli — izin gerekmiyor
    }
  }

  // 2. Supabase Storage (eski kayitlar bu adreslerde olabilir).
  add(process.env.NEXT_PUBLIC_SUPABASE_URL, "/storage/v1/object/public/**");

  // 3. Elle eklenen ek alan adlari (ayri bir CDN gibi).
  for (const host of (process.env.ALLOWED_MEDIA_HOSTS ?? "").split(",")) {
    const trimmed = host.trim();
    if (!trimmed) continue;
    add(trimmed.includes("://") ? trimmed : `https://${trimmed}`, "/**");
  }

  return patterns;
}

const nextConfig: NextConfig = {
  // MADDE 21 — sunucu teknolojisi "X-Powered-By" ile ifsa edilmez.
  // proxy.ts bu basligi silmeye calisir ama Next onu proxy SONRASI
  // ekler; tek guvenilir yol yapilandirmadan kapatmak.
  poweredByHeader: false,

  // Prisma sunucu tarafinda kalir, client bundle'a girmez.
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg"],

  images: {
    // Panelden yuklenen gorsellerin adresleri.
    remotePatterns: mediaPatterns(),

    // ----------------------------------------------------------
    //  YALNIZCA GELISTIRME — ozel IP'ye izin
    //
    //  Next 16, optimize edecegi gorselin host'unu cozup OZEL
    //  IP'ye dusuyorsa istegi reddeder (SSRF korumasi). Dogru
    //  bir varsayilan: aksi halde optimizer, ic aga istek
    //  attirmak icin kullanilabilecek bir arac olurdu.
    //
    //  Ama yerelde medya adresi http://localhost:3000/media
    //  ve localhost 127.0.0.1'e cozuluyor. Bu bayrak olmadan
    //  gelistirmede HICBIR yuklenen gorsel gorunmez; uustelik
    //  hata mesaji ("url parameter is not allowed") sanki
    //  remotePatterns yanlismis gibi yaniltiyor.
    //
    //  URETIMDE KAPALI. Orada adres telif-eticaret-sitesi.example ve genel bir
    //  IP'ye cozuluyor; bayraga zaten gerek yok. Kosul
    //  NODE_ENV'e bagli, elle degistirilebilir bir sabite degil.
    // ----------------------------------------------------------
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",

    // SVG haric tum formatlar Next tarafindan otomatik islenir.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 420, 640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },

  // MADDE 14.2 — production'da source map kapali,
  // console ciktilari temizlenir (error haric).
  productionBrowserSourceMaps: false,
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
};

export default nextConfig;