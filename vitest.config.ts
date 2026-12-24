import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Lets the unit and integration suites run at the same time.
  cacheDir: `node_modules/.vite-${process.env.VITEST_SUITE ?? "all"}`,
  test: {
    include: ["tests/**/*.{test,spec}.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  },
});
