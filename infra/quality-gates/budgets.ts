export interface SizeBudget {
  name: string;
  baseline: number;
  headroom: number;
  protects: string;
}

export interface PackageBoundary {
  name: string;
  limit: string;
  forbidden: RegExp;
  protects: string;
  fix: string;
}

export const SizeBudgets = {
  "client-entry-js": {
    name: "JS every page loads",
    baseline: 457_671,
    headroom: 0.05,
    protects: "The first load, on a phone's connection",
  },
  "client-page-js": {
    name: "JS of the heaviest page",
    baseline: 586_518,
    headroom: 0.05,
    protects: "Opening an invitation link",
  },
  "client-largest-chunk": {
    name: "Largest JS file",
    baseline: 1_030_511,
    headroom: 0.05,
    protects: "Opening the map, the largest file today",
  },
  "client-total-js": {
    name: "All client JS",
    baseline: 1_776_200,
    headroom: 0.05,
    protects: "Growth that hides in files loaded on demand",
  },
  "client-css": {
    name: "All CSS",
    baseline: 145_763,
    headroom: 0.05,
    protects: "The stylesheet that blocks the first paint",
  },
  "server-boot-js": {
    name: "Server code loaded before the first answer",
    baseline: 1_935_100,
    headroom: 0.05,
    protects: "How long a restart keeps players out",
  },
  "server-total-js": {
    name: "All bundled server code",
    baseline: 4_964_600,
    headroom: 0.05,
    protects: "The size of what is deployed",
  },
} satisfies Record<string, SizeBudget>;

export type SizeBudgetId = keyof typeof SizeBudgets;

export const PackageBoundaries = {
  "client-server-code": {
    name: "Server-only code in the browser",
    limit: "none",
    forbidden:
      /^(src\/modules\/[^/]+\/server\/|src\/server\/(?!shared\/http\/(middleware|functions)\/)|nitro$)/,
    protects: "The catalogue, which has every answer, staying on the server",
    fix: "Follow the import from the client file that reaches it, and move the shared part to the module's domain or contracts.",
  },
  "production-demo-code": {
    name: "Demo data and test doubles in the built app",
    limit: "none",
    forbidden:
      /^src\/(client\/(mock\/|shared\/container\/dev\.ts$)|modules\/[^/]+\/client\/app\/(repositories|gateways)\/Test|(.+\/)?gateways\/(fixed|memory|scripted|test)\.)/,
    protects: "Players playing the real game, never a double",
    fix: "Only dev:mock and tests wire a double. Import the port, and let the container or server/production.ts pick the adapter.",
  },
  "client-map-on-demand": {
    name: "Map library in a page's first load",
    limit: "none",
    forbidden: /^maplibre-gl$/,
    protects: "Typing a name on the first screen without waiting for the map",
    fix: 'Import MapLibrary.ts only through import("./MapLibrary").',
  },
  "server-map-on-demand": {
    name: "Map library loaded at server start",
    limit: "none",
    forbidden: /^maplibre-gl$/,
    protects: "The server's start: it never draws a map",
    fix: 'Import MapLibrary.ts only through import("./MapLibrary").',
  },
} satisfies Record<string, PackageBoundary>;

export type PackageBoundaryId = keyof typeof PackageBoundaries;
