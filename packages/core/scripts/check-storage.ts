import { config } from "dotenv";
import path from "node:path";

config({ path: path.resolve(process.cwd(), "../../.env") });

// ============================================================
//  DEPOLAMA TANI ARACI
//
//    npm run check:storage
//
//  Gercek bir dosya yukler, adresin erisilebildigini dogrular
//  ve dosyayi siler. check:smtp ile ayni mantik: yanlis
//  yapilandirma ilk gorsel yuklenmeye calisildiginda degil,
//  BURADA fark edilsin.
// ============================================================

function present(value: string | undefined): string {
  return value && value.length > 0 ? "tanimli" : "EKSIK";
}

async function main() {
  const driver =
    process.env.STORAGE_DRIVER ??
    (process.env.NEXT_PUBLIC_SUPABASE_URL ? "supabase" : "local");

  console.log("Yapilandirma");
  console.log("────────────────────────────────────────────");
  console.log(`  STORAGE_DRIVER          : ${driver}`);

  if (driver === "supabase") {
    console.log(
      `  NEXT_PUBLIC_SUPABASE_URL: ${process.env.NEXT_PUBLIC_SUPABASE_URL || "EKSIK"}`,
    );
    console.log(
      `  SERVICE/SECRET KEY      : ${present(
        process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
      )}`,
    );
    console.log(
      `  STORAGE_PUBLIC_BUCKET   : ${process.env.STORAGE_PUBLIC_BUCKET ?? "public-media"}`,
    );
  } else {
    console.log(
      `  STORAGE_PUBLIC_DIR      : ${process.env.STORAGE_PUBLIC_DIR ?? "/var/www/telif-eticaret/media"}`,
    );
    console.log(
      `  NEXT_PUBLIC_MEDIA_URL   : ${process.env.NEXT_PUBLIC_MEDIA_URL ?? "/media"}`,
    );
  }

  const { getAllowedMediaHosts, isOwnMediaUrl } = await import("../src/media/urls");
  console.log(
    `  Izinli gorsel host'lari : ${getAllowedMediaHosts().join(", ") || "(yok — yalnizca goreli yollar)"}`,
  );
  console.log("");

  // ----------------------------------------------------------
  //  GERCEK GIDIS-DONUS
  // ----------------------------------------------------------
  const { getStorage } = await import("../src/storage/index");
  const { generateSafeFilename, buildStoragePath } = await import(
    "../src/storage/validate"
  );
  const sharp = (await import("sharp")).default;

  console.log("Deneme dosyasi yukleniyor...\n");

  let storage;
  try {
    storage = await getStorage();
  } catch (error) {
    console.error(
      "BASARISIZ — surucu baslatilamadi:\n  " +
        (error instanceof Error ? error.message : String(error)) +
        "\n",
    );
    process.exit(1);
  }

  const body = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#c9a227" },
  })
    .webp()
    .toBuffer();

  const storagePath = buildStoragePath("medya", generateSafeFilename("webp"));

  let url: string;
  try {
    const result = await storage.upload({
      path: storagePath,
      body,
      contentType: "image/webp",
      isPrivate: false,
    });
    url = result.url;
    console.log(`  Yukleme     : OK  (${storagePath})`);
    console.log(`  Public URL  : ${url}`);
  } catch (error) {
    console.error(
      "\nBASARISIZ — yukleme:\n  " +
        (error instanceof Error ? error.message : String(error)) +
        "\n\nSik nedenler:\n" +
        "  - Bucket olusturulmamis veya adi farkli (STORAGE_PUBLIC_BUCKET)\n" +
        "  - Bucket 'public' isaretli degil\n" +
        "  - Service role key yanlis\n",
    );
    process.exit(1);
  }

  // Adres, urun formunun kabul edecegi bicimde mi?
  // Etmiyorsa yuklenen gorsel hicbir urune baglanamaz.
  if (isOwnMediaUrl(url)) {
    console.log("  URL kontrolu: OK  (ürün formunda kabul edilir)");
  } else {
    console.warn(
      "  URL kontrolu: UYARI — bu adres ürün formunda REDDEDILIR.\n" +
        "                ALLOWED_MEDIA_HOSTS degiskenine host'u ekleyin:\n" +
        `                ${(() => {
          try {
            return new URL(url).hostname;
          } catch {
            return url;
          }
        })()}`,
    );
    process.exitCode = 1;
  }

  // Goreli adres fetch edilemez; yalnizca mutlak adreste dene.
  if (url.startsWith("http")) {
    const res = await fetch(url, { cache: "no-store" });
    console.log(
      `  Erisim      : ${res.ok ? "OK" : "BASARISIZ"}  (HTTP ${res.status})`,
    );
    if (!res.ok) process.exitCode = 1;
  } else {
    console.log("  Erisim      : atlandi (goreli adres — web sunucusu servis eder)");
  }

  try {
    await storage.delete(storagePath, false);
    console.log("  Silme       : OK");
  } catch (error) {
    console.warn(
      "  Silme       : BASARISIZ — " +
        (error instanceof Error ? error.message : String(error)),
    );
    process.exitCode = 1;
  }

  console.log(
    process.exitCode ? "\nSorun var, yukaridaki satirlara bakin.\n" : "\nDepolama calisiyor.\n",
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
