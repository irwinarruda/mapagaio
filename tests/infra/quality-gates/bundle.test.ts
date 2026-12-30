import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PackageBoundaries } from "~/infra/quality-gates/budgets";
import { measureBundle } from "~/infra/quality-gates/bundle";
import { evaluateBoundaries } from "~/infra/quality-gates/evaluate";

interface ChunkOptions {
  isEntry?: boolean;
  source?: string;
  imports?: string[];
  dynamicImports?: string[];
  modules?: string[];
}

function chunk(fileName: string, options: ChunkOptions = {}) {
  return {
    fileName,
    isEntry: options.isEntry ?? false,
    source: options.source,
    imports: options.imports ?? [],
    dynamicImports: options.dynamicImports ?? [],
    modules: Object.fromEntries(
      (options.modules ?? []).map((module) => [module, 10]),
    ),
  };
}

function page(route: string) {
  const [feature] = route.split("/");
  return `src/modules/${feature}/client/routes/${route}.tsx?tsr-split=component`;
}

function appFile(name: string) {
  return `node_modules/.nitro/vite/services/ssr/assets/${name}-aaaaaaaa.js`;
}

const client = [
  chunk("assets/index-aaaaaaaa.js", {
    isEntry: true,
    dynamicImports: ["assets/rooms-aaaaaaaa.js", "assets/videos-aaaaaaaa.js"],
    modules: ["node_modules/react-dom/index.js"],
  }),
  chunk("assets/rooms-aaaaaaaa.js", {
    source: page("rooms"),
    imports: ["assets/index-aaaaaaaa.js"],
  }),
  chunk("assets/room-aaaaaaaa.js", {
    source: page("rooms/$code"),
    imports: ["assets/index-aaaaaaaa.js", "assets/shared-aaaaaaaa.js"],
    dynamicImports: ["assets/MapLibrary-aaaaaaaa.js"],
  }),
  chunk("assets/videos-aaaaaaaa.js", { source: page("videos/index") }),
  chunk("assets/shared-aaaaaaaa.js"),
  chunk("assets/MapLibrary-aaaaaaaa.js", {
    modules: ["node_modules/maplibre-gl/dist/maplibre-gl.js"],
  }),
];
const server = [
  chunk("index.mjs", { isEntry: true, dynamicImports: ["ssr.mjs"] }),
  chunk("ssr.mjs", { dynamicImports: ["router.mjs", "start.mjs"] }),
  chunk("start.mjs", { source: appFile("start") }),
  chunk("router.mjs", {
    source: appFile("router"),
    imports: ["zod.mjs"],
    dynamicImports: ["map.mjs"],
  }),
  chunk("zod.mjs", {
    modules: ["node_modules/zod/index.js"],
  }),
  chunk("map.mjs", {
    modules: ["node_modules/maplibre-gl/dist/maplibre-gl.js"],
  }),
];
const sizes: Record<string, number> = {
  "public/assets/index-aaaaaaaa.js": 100,
  "public/assets/rooms-aaaaaaaa.js": 20,
  "public/assets/room-aaaaaaaa.js": 30,
  "public/assets/videos-aaaaaaaa.js": 45,
  "public/assets/shared-aaaaaaaa.js": 5,
  "public/assets/MapLibrary-aaaaaaaa.js": 400,
  "public/assets/index-aaaaaaaa.css": 7,
  "server/index.mjs": 1,
  "server/ssr.mjs": 2,
  "server/router.mjs": 4,
  "server/zod.mjs": 8,
  "server/map.mjs": 16,
  "server/start.mjs": 32,
};

describe("bundle measurements", () => {
  let output: string;

  beforeEach(() => {
    output = mkdtempSync(path.join(tmpdir(), "quality-gates-"));
    for (const [file, size] of Object.entries(sizes)) {
      mkdirSync(path.dirname(path.join(output, file)), { recursive: true });
      writeFileSync(path.join(output, file), "x".repeat(size));
    }
  });

  afterEach(() => {
    rmSync(output, { recursive: true });
  });

  test("weighs what the browser loads at first, per page and in total", () => {
    const measured = measureBundle({ client, nitro: server }, output).sizes;

    expect(measured["client-entry-js"].bytes).toBe(100);
    expect(measured["client-page-js"]).toMatchObject({
      bytes: 155,
      subject: "/rooms/$code",
    });
    expect(measured["client-largest-chunk"]).toMatchObject({
      bytes: 400,
      subject: "MapLibrary",
      packages: { "maplibre-gl": 10 },
    });
    expect(measured["client-total-js"].bytes).toBe(600);
    expect(measured["client-css"].bytes).toBe(7);
  });

  test("weighs the server up to its first answer, without what it loads later", () => {
    const measured = measureBundle({ client, nitro: server }, output).sizes;

    expect(measured["server-boot-js"].bytes).toBe(47);
    expect(measured["server-total-js"].bytes).toBe(63);
  });

  test.each([
    [
      "one import later",
      [
        chunk("index.mjs", { isEntry: true, dynamicImports: ["wrapper.mjs"] }),
        chunk("wrapper.mjs", { dynamicImports: ["ssr.mjs"] }),
        ...server.slice(1),
      ],
    ],
    [
      "one import sooner",
      [
        chunk("index.mjs", { isEntry: true, imports: ["ssr.mjs"] }),
        ...server.slice(1),
      ],
    ],
  ])("still stops at the app when the server reaches it %s", (_when, nitro) => {
    writeFileSync(path.join(output, "server/wrapper.mjs"), "");
    const { sizes: measured, packages } = measureBundle(
      { client, nitro },
      output,
    );

    expect(measured["server-boot-js"].bytes).toBe(47);
    expect(packages["server-map-on-demand"]).toContain("zod");
    expect(packages["server-map-on-demand"]).not.toContain("maplibre-gl");
  });

  test("accepts code that is loaded on demand", () => {
    const { packages } = measureBundle({ client, nitro: server }, output);

    expect(
      evaluateBoundaries(PackageBoundaries, packages).map(
        ({ status }) => status,
      ),
    ).toEqual(["pass", "pass", "pass", "pass"]);
  });

  test.each([
    [
      "client-server-code",
      "src/modules/videos/server/repositories/videos.json",
      {
        client: [
          ...client.slice(0, -1),
          chunk("assets/MapLibrary-aaaaaaaa.js", {
            modules: ["src/modules/videos/server/repositories/videos.json"],
          }),
        ],
        nitro: server,
      },
    ],
    [
      "client-map-on-demand",
      "maplibre-gl",
      {
        client: client.map((item) =>
          item.source === page("videos/index")
            ? { ...item, imports: ["assets/MapLibrary-aaaaaaaa.js"] }
            : item,
        ),
        nitro: server,
      },
    ],
    [
      "server-map-on-demand",
      "maplibre-gl",
      {
        client,
        nitro: server.map((item) =>
          item.fileName === "router.mjs"
            ? { ...item, imports: ["map.mjs"] }
            : item,
        ),
      },
    ],
  ])("%s names the packages that crossed it: %s", (id, names, report) => {
    const { packages } = measureBundle(report, output);
    const failed = evaluateBoundaries(PackageBoundaries, packages).filter(
      ({ status }) => status === "fail",
    );

    expect(failed.map((gate) => gate.id)).toEqual([id]);
    expect(failed[0]?.diagnosis).toContain(`Found ${names}.`);
  });

  test("refuses to pass when the build recorded nothing to measure", () => {
    expect(() => measureBundle({ client }, output)).toThrow('no "nitro"');
    expect(() =>
      measureBundle({ client: client.slice(0, 1), nitro: server }, output),
    ).toThrow("no page");
    expect(() =>
      measureBundle(
        {
          client,
          nitro: server.filter(({ fileName }) => fileName !== "router.mjs"),
        },
        output,
      ),
    ).toThrow("never loads the app's router and start files");
  });
});
