import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { bundleReport } from "./plugins/bundle-report.ts";
import { routes as virtualRoutes } from "./src/routes.ts";
import { SECURITY_HEADERS } from "./src/server/shared/http/utils/security-headers.ts";

const ports: Record<string, number> = { mock: 3300, "mock-test": 3310 };

export default defineConfig(({ mode }) => {
  const isMock = mode === "mock" || mode === "mock-test";
  return {
    cacheDir: `node_modules/.vite/${mode}`,
    resolve: { tsconfigPaths: true },
    plugins: [
      tailwindcss(),
      tanstackStart({
        importProtection: {
          behavior: "error",
          client: {
            files: ["src/server/**", "src/modules/*/server/**"],
            // What Start itself strips down to a browser stub.
            excludeFiles: [
              "**/node_modules/**",
              "src/server/shared/http/{functions,middleware}/**",
            ],
          },
        },
        start: { entry: isMock ? "client/mock/start.ts" : undefined },
        router: {
          entry: isMock ? "client/mock/router.tsx" : undefined,
          routesDirectory: ".",
          generatedRouteTree: "./routeTree.gen.ts",
          virtualRouteConfig: virtualRoutes,
        },
      }),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      nitro({
        preset: "node-server",
        routeRules: { "/**": { headers: SECURITY_HEADERS } },
      }),
      bundleReport("quality-report/bundle.json"),
    ],
    server: {
      port: ports[mode] ?? 3000,
      strictPort: mode === "mock-test",
      // The first page opened then finds its screens compiled.
      warmup: { clientFiles: ["./src/modules/*/client/screens/**/*.tsx"] },
    },
  };
});
