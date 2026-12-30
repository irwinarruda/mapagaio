import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // The names under which TanStack Start looks for the app it serves.
    alias: {
      "#tanstack-router-entry": resolve("tests/support/server-router.ts"),
      "tanstack-start-manifest:v": resolve("tests/support/start-manifest.ts"),
      "#tanstack-start-entry": resolve("src/start.ts"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    server: { deps: { inline: [/@tanstack\/(react-start|start-)/] } },
  },
});
