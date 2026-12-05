import { config } from "dotenv";
import path from "node:path";
import type { NextConfig } from "next";

// .env monorepo KOKUNDE duruyor, bu uygulama apps/admin icinde.
// Tek kaynak ilkesi (Madde 14.3): secret'lar tek dosyada tutulur,
// her uygulamaya kopyalanmaz — kopya sayisi arttikca sizma riski artar.
config({ path: path.resolve(process.cwd(), "../../.env") });

const nextConfig: NextConfig = {
  // MADDE 21 — sunucu teknolojisi "X-Powered-By" ile ifsa edilmez.
  // proxy.ts bu basligi silmeye calisir ama Next onu proxy SONRASI
  // ekler; tek guvenilir yol yapilandirmadan kapatmak.
  poweredByHeader: false,

  // Prisma sunucu tarafinda kalir, client bundle'a girmez.
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg"],

  experimental: {
    serverActions: {
      /*
        Next.js Server Action'larinda varsayilan istek govdesi
        siniri 1 MB. Bunu asan istek sunucuya hic ulasmadan
        413 ile reddediliyor — kullanici anlamli bir hata
        yerine belirsiz bir hata goruyor.

        Bu deger, govdesi en buyuk olabilen action'i
        karsilamali. Su an bu, GORSEL DONUSTURUCU:
        MAX_FILE_SIZE = 15 MB (apps/admin/app/sistem/actions.ts).
        multipart/form-data siniri ~10-20 KB ek yuk getirir,
        o yuzden 16 MB.

        Diger yukleyiciler (tanitim penceresi videosu 10 MB,
        medya gorseli 2 MB) kendi daha dar sinirlarini action
        icinde uyguluyor ve dostane hata mesaji donduruyor;
        buradaki tavan yalnizca istegin sunucuya ULASMASINI
        garantiler.
      */
      bodySizeLimit: "16mb",
    },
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