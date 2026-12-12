// Testes automatizados só para as regras de cálculo em lib/regras (CLAUDE.md).
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    include: ["lib/regras/**/*.test.ts"],
    environment: "node",
    // As regras de data rodam no fuso do negócio, não no da máquina.
    env: { TZ: "America/Sao_Paulo" },
    passWithNoTests: true,
  },
});
