import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/client/**/*.test.tsx"],
    setupFiles: ["tests/support/setup-ui.ts"],
  },
});
