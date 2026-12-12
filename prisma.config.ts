import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations pedem conexão de sessão (Supabase: pooler, porta 5432), em
    // DATABASE_URL_UNPOOLED. O sistema usa DATABASE_URL (pooler, porta 6543).
    url: process.env["DATABASE_URL_UNPOOLED"] ?? process.env["DATABASE_URL"],
  },
});
