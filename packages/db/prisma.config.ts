import { config } from "dotenv";
import path from "node:path";
import { defineConfig, env } from "prisma/config";

// .env dosyasi monorepo KOKUNDE duruyor, bu dosya ise packages/db icinde.
// Once koke bak, bulamazsa yerel dizine bak.
// dotenv zaten tanimli degiskenlerin uzerine yazmaz — ilk bulunan gecerli olur.
config({ path: path.resolve(process.cwd(), "../../.env") });
config({ path: path.resolve(process.cwd(), ".env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // MIGRATION icin DIRECT baglanti (port 5432).
    url: env("DIRECT_URL"),
  },
});