import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const Root = path.resolve(import.meta.dirname, "../..");
const Rooms = "src/modules/rooms/server";
const RoomScreen = "src/modules/rooms/client/screens/RoomScreen";
const RoomApp = "src/modules/rooms/client/app";
const ServerImports = `import "../b";\nimport "~/client/shared/stores/app";\nimport "~/server/production";\nimport "~/modules/chat/server/gateways/fixed.storage";`;

type Fixture = [rule: string, file: string, source: string];

const Bad: Fixture[] = [
  ["Use ~/ across", "src/client/libs/a/bad.ts", `import "../b";`],
  ["Use ~/ across", "tests/domain/rooms/bad.test.ts", `import "../b";`],
  ["noEnum", "src/modules/rooms/domain/enum.ts", "export enum A { B }"],
  [
    "noConstEnum error",
    "src/modules/rooms/domain/const-enum.ts",
    "export const enum A { B }",
  ],
  [
    "noNestedTernary",
    "src/modules/rooms/domain/ternary.ts",
    "export function f(a: number) { return a ? 1 : a > 2 ? 2 : 3; }",
  ],
  [
    "noBarrelFile",
    "src/modules/rooms/domain/barrel.ts",
    `export { a } from "./a";`,
  ],
  [
    "noImportCycles",
    "src/modules/rooms/domain/cycle-a.ts",
    `import { b } from "./cycle-b";\nexport const a = b;`,
  ],
  [
    "noImportCycles",
    "src/modules/rooms/domain/cycle-b.ts",
    `import { a } from "./cycle-a";\nexport const b = a;`,
  ],
  [
    "noFloatingPromises",
    `${Rooms}/services/floating.service.ts`,
    "async function save() {}\nexport function f() { save(); }",
  ],
  [
    "useConsistentFunctionStyle",
    `${Rooms}/services/arrow.service.ts`,
    "export const f = () => 1;",
  ],
  [
    "useConsistentBooleanName",
    `${Rooms}/services/boolean.service.ts`,
    "export const ready = 1 > 2;",
  ],
  [
    "useNodejsImportProtocol",
    "src/server/shared/errors/node.ts",
    `import "path";`,
  ],
  [
    "A closed set of ours",
    "src/modules/rooms/domain/union.ts",
    `export type Side = "left" | "right";`,
  ],
  [
    "A closed set of ours",
    `${RoomApp}/services/UnionService.ts`,
    `export type S = { side?: "left" | "right" };`,
  ],
  [
    "noNestedTernary",
    `${RoomScreen}/Nested.tsx`,
    "export function A(p: P) { return p.a ? <i /> : p.b ? <b /> : <u />; }",
  ],
  ["noReExportAll", "src/modules/rooms/domain/all.ts", `export * from "./a";`],
  [
    "The domain imports only",
    "src/modules/rooms/domain/fs.ts",
    `import "node:fs";`,
  ],
  [
    "The domain imports only",
    "src/modules/rooms/domain/dynamic.ts",
    `export const load = () => import("~/modules/rooms/contracts/http/room");`,
  ],
  [
    "noRestrictedGlobals",
    "src/modules/rooms/domain/process.ts",
    "export const a = process.argv;",
  ],
  ...["fetch", "setTimeout", "setInterval", "performance", "crypto"].map(
    (name): Fixture => [
      "noRestrictedGlobals",
      `src/modules/rooms/domain/global-${name.toLowerCase()}.ts`,
      `export const a = ${name};`,
    ],
  ),
  ...["Date.now()", "Date.now", "new Date()", "Math.random()"].map(
    (source, index): Fixture => [
      "No clock and no chance",
      `src/modules/rooms/domain/clock-${index}.ts`,
      `export const a = ${source};`,
    ],
  ),
  ...["rejects.toThrow()", "resolves.toBe(2)", "resolves.not.toBe(2)"].map(
    (check, index): Fixture => [
      "Await it",
      `tests/domain/rooms/unawaited-${index}.test.ts`,
      `test("a", async () => { expect(run()).${check}; });`,
    ],
  ),
  [
    "useNullishCoalescing",
    `${Rooms}/services/default.service.ts`,
    "export function f(a?: number) { return a || 1; }",
  ],
  [
    "noUnusedTemplateLiteral",
    "src/modules/rooms/domain/backticks.ts",
    "export const a = `b`;",
  ],
  [
    "useConsistentFunctionStyle",
    "infra/scripts/arrow.ts",
    "export const f = () => 1;",
  ],
  [
    "Contracts import only",
    "src/modules/rooms/contracts/http/react.ts",
    `import "react";`,
  ],
  [
    "noRestrictedGlobals",
    "src/modules/rooms/contracts/http/bun.ts",
    "export const a = Bun.env;",
  ],
  [
    "noRestrictedGlobals",
    "src/modules/rooms/contracts/http/process.ts",
    "export const a = process.argv;",
  ],
  [
    "noRestrictedGlobals",
    "src/modules/rooms/domain/bun.ts",
    "export const a = Bun.env;",
  ],
  [
    "useFilenamingConvention",
    "src/modules/rooms/domain/RoomRule.ts",
    "export {};",
  ],
  [
    "useFilenamingConvention",
    `${RoomApp}/services/room-service.ts`,
    "export {};",
  ],
  [
    "never imports the client",
    "src/server/shared/errors/client.ts",
    `import "~/client/router";`,
  ],
  [
    "reach the production graph",
    "src/server/shared/errors/production.ts",
    `import "~/server/production";`,
  ],
  ["never wires a test double", "src/server/server.ts", ServerImports],
  [
    "noProcessEnv",
    `${Rooms}/services/env.service.ts`,
    "export const a = process.env.A;",
  ],
  ["noConsole", `${Rooms}/services/log.service.ts`, "console.log(1);"],
  [
    "A controller parses",
    `${Rooms}/controllers/repository.controller.ts`,
    `import "~/modules/rooms/server/repositories/room.repository";`,
  ],
  [
    "A service imports",
    `${Rooms}/services/http.service.ts`,
    `import "~/server/shared/http/utils/http";`,
  ],
  [
    "Depend on the gateway interface",
    `${Rooms}/services/gateway.service.ts`,
    `import "~/modules/videos/server/gateways/acme.catalogue";`,
  ],
  [
    "has no I/O of its own",
    `${Rooms}/services/node.service.ts`,
    `import "node:crypto";`,
  ],
  [
    "A repository imports",
    `${Rooms}/repositories/service.repository.ts`,
    `import "~/modules/rooms/server/services/room.service";`,
  ],
  [
    "A gateway imports",
    "src/modules/videos/server/gateways/repository.ts",
    `import "~/modules/videos/server/repositories/chat.repository";`,
  ],
  [
    "A util imports",
    `${Rooms}/utils/gateway.ts`,
    `import "~/modules/videos/server/gateways/catalogue";`,
  ],
  [
    "imports only lower levels",
    "src/modules/videos/server/services/up.service.ts",
    `import "~/modules/rooms/server/services/video.service";`,
  ],
  [
    "imports only lower levels",
    "src/modules/videos/domain/up.ts",
    `import "~/modules/rooms/domain/chat";`,
  ],
  [
    "implements the interface",
    "src/modules/videos/server/gateways/acme.speech.ts",
    "export class AcmeSpeech {}",
  ],
  [
    "has no environment settings",
    `${Rooms}/services/meta.service.ts`,
    "export const a = import.meta.env.A;",
  ],
  ["noNull", "src/modules/rooms/domain/null.ts", "export const a = null;"],
  [
    "Parse the payload",
    `${RoomApp}/repositories/ApiCast.ts`,
    "export const f = async (r: Response) => (await r.json()) as Room;",
  ],
  [
    "Parse the payload",
    `${RoomApp}/repositories/ApiAnnotated.ts`,
    "export async function f(r: Response) { const a: Room = await r.json(); return a; }",
  ],
  [
    "Parse the payload",
    `${RoomApp}/repositories/ApiLet.ts`,
    "export async function f(r: Response) { let a: Room = await r.json(); a = await r.json(); return a; }",
  ],
  [
    "parses its URL parameters",
    `${Rooms}/controllers/web-missing.controller.ts`,
    "export const f = async ({ params }: A) => (await service.get(params.roomId)) === undefined;",
  ],
  [
    "Import the type at the top",
    "src/modules/rooms/domain/inline.ts",
    `export type A = import("~/server/production").B;`,
  ],
  [
    "has no I/O of its own",
    `${Rooms}/services/promises.service.ts`,
    `import "node:fs/promises";`,
  ],
  ["never the other way", "src/server/server.ts", ServerImports],
  ["never imports the client", "src/server/server.ts", ServerImports],
  ["Use ~/ across", "src/server/server.ts", ServerImports],
  [
    "parses its URL parameters",
    `${Rooms}/controllers/web-raw.controller.ts`,
    "export const f = ({ params }: A) => service.get(params.roomId);",
  ],
  [
    "ends in DTO",
    "src/modules/rooms/domain/dto.ts",
    "export type RoomDto = string;",
  ],
  [
    "ends in DTO",
    "src/modules/rooms/contracts/http/schema.ts",
    `import { z } from "zod/mini";\nexport const Room = z.object({});`,
  ],
  [
    "The domain imports only zod/mini",
    "src/modules/rooms/domain/heavy.ts",
    `import { z } from "zod";\nexport const Room = z.object({});`,
  ],
  [
    "Colors come from the theme",
    `${RoomScreen}/Hex.tsx`,
    `export const a = "#ff0000";`,
  ],
  [
    "Colors come from the theme",
    `${RoomScreen}/Arbitrary.tsx`,
    `export const A = () => <p className="p-2 bg-[#ff0000]" />;`,
  ],
  [
    "Colors come from the theme",
    `${RoomScreen}/Rgb.tsx`,
    "export const a = `rgba(0, 0, 0, 1)`;",
  ],
  [
    "no dark: variant",
    `${RoomScreen}/Dark.tsx`,
    `export const A = () => <p className="p-2 dark:bg-card" />;`,
  ],
  [
    "Brand text is text-primary-fg",
    `${RoomScreen}/Brand.tsx`,
    `export const A = () => <p className="hover:text-primary p-2" />;`,
  ],
  [
    "tinted background",
    `${RoomScreen}/Tint.tsx`,
    `export const A = () => <p className="bg-success/10" />;`,
  ],
  [
    "Tailwind's own palette",
    `${RoomScreen}/Hue.tsx`,
    `export const A = () => <p className="text-blue-500" />;`,
  ],
  [
    "one theme's scale",
    `${RoomScreen}/ThemeScale.tsx`,
    `export const A = () => <p className="fill-lavender-9" />;`,
  ],
  [
    "selects what it renders",
    `${RoomScreen}/Store.tsx`,
    "export const A = () => useApp().rooms.length;",
  ],
  [
    "selects what it renders",
    `${RoomScreen}/State.tsx`,
    "export const A = () => useApp.getState().rooms.length;",
  ],
  [
    "A screen keeps no state of its own",
    `${RoomScreen}/OwnState.tsx`,
    `import { useState } from "react";\nexport const a = useState;`,
  ],
  [
    "go through ShareService",
    "src/modules/rooms/client/components/Copy.tsx",
    `export const copy = () => navigator.clipboard.writeText("a");`,
  ],
  ["noAlert", `${RoomScreen}/Confirm.tsx`, `confirm("Sure?");`],
  [
    "noRestrictedElements",
    `${RoomScreen}/Raw.tsx`,
    `export const A = () => <select aria-label="a" />;`,
  ],
  [
    "noRestrictedElements",
    `${RoomScreen}/RawDialog.tsx`,
    "export const A = () => <dialog />;",
  ],
  [
    "noRestrictedElements",
    `${RoomScreen}/RawSelect.tsx`,
    `export const A = () => <select aria-label="a" />;`,
  ],
  [
    "through HTTP",
    `${RoomApp}/repositories/ApiServer.ts`,
    `import "~/modules/rooms/server/services/room.service";`,
  ],
  [
    "never reach production code",
    `${RoomApp}/repositories/ApiMock.ts`,
    `import "~/client/mock/db";`,
  ],
  [
    "never reach production code",
    `${RoomApp}/services/DoubleService.ts`,
    `import "~/modules/rooms/client/app/repositories/TestRoomRepository";`,
  ],
  [
    "never reach production code",
    "src/client/shared/container/app.ts",
    `import "~/modules/rooms/client/app/repositories/TestRoomRepository";`,
  ],
  ["free of React", `${RoomApp}/services/ReactService.ts`, `import "react";`],
  [
    "from get()",
    `${RoomApp}/services/StoreService.ts`,
    `import { useApp } from "~/client/shared/stores/app";\nexport const { getState } = useApp;`,
  ],
  [
    "container picks the adapter",
    `${RoomApp}/services/AdapterService.ts`,
    `import "~/modules/rooms/client/app/repositories/ApiRoomRepository";`,
  ],
  [
    "container picks the adapter",
    `${RoomApp}/services/PlayerAdapterService.ts`,
    `import "~/modules/rooms/client/app/gateways/YouTubeVideoPlayerGateway";`,
  ],
  [
    "noRestrictedGlobals",
    `${RoomApp}/services/FetchService.ts`,
    `export const load = () => fetch("/api/v1/rooms");`,
  ],
  [
    "noRestrictedGlobals",
    `${RoomScreen}/Stream.tsx`,
    `export const open = () => new EventSource("/api/v1/rooms");`,
  ],
  [
    "noRestrictedGlobals",
    "src/modules/rooms/client/components/Storage.tsx",
    `export const read = () => localStorage.getItem("a");`,
  ],
  [
    "acts through useApp",
    `${RoomScreen}/Repository.tsx`,
    `import "~/modules/rooms/client/app/repositories/IRoomRepository";`,
  ],
  [
    "acts through useApp",
    "src/client/routes/container.tsx",
    `import "~/client/shared/container";`,
  ],
  ["No role lives here", "src/shared/helper.ts", "export {};"],
  ["No role lives here", `${Rooms}/services/helper.ts`, "export {};"],
  ["No role lives here", "tests/rooms/lost.test.ts", "export {};"],
  ["No role lives here", "tests/server/rooms/view.test.tsx", "export {};"],
  [
    "imports only lower levels",
    "src/modules/videos/client/app/services/LazyService.ts",
    `export const load = () => import("~/modules/rooms/contracts/http/room");`,
  ],
  [
    "useConsistentMethodSignatures",
    `${RoomApp}/services/SignatureService.ts`,
    "export type S = { save: (id: string) => void };",
  ],
  [
    "useConsistentMethodSignatures",
    "src/modules/videos/server/gateways/signature.ts",
    "export type SignatureGateway = { save: (id: string) => void };",
  ],
  [
    "Write it as a method",
    `${RoomApp}/services/ArrowService.ts`,
    "export const createA: ServiceCreator<A> = (set) => ({ save: (id) => set({ id }) });",
  ],
  [
    "Write it as a method",
    `${Rooms}/services/callback.service.ts`,
    "export function f(a: A) { return a.open({ onRead: function () { return 1; } }); }",
  ],
  [
    "Write it as a method",
    "src/client/shared/hooks/useThing.ts",
    "export function useThing() { return { read: (id: string) => id }; }",
  ],
  [
    "Put a helper below the service",
    `${RoomApp}/services/CreatorHelperService.ts`,
    "export const createA: ServiceCreator<A> = (set) => {\n  let latest = 0;\n  function next() { set({ latest: ++latest }); }\n  return { next };\n};",
  ],
  [
    "Put a helper below the service",
    `${RoomApp}/services/ActionHelperService.ts`,
    "export const createA: ServiceCreator<A> = (set) => ({\n  save() {\n    const finish = (id: number) => set({ id });\n    finish(1);\n  },\n});",
  ],
  [
    "A private helper of a service starts with _",
    `${RoomApp}/services/HelperNameService.ts`,
    "function submit() {}\nexport function run() { submit(); }",
  ],
  [
    "The service comes first",
    `${RoomApp}/services/HelperFirstService.ts`,
    "function _submit() {}\n\nexport const createA: ServiceCreator<A> = () => ({\n  save() {\n    _submit();\n  },\n});",
  ],
  [
    "Take it out first",
    `${RoomApp}/services/InlineReadService.ts`,
    "export const createA: ServiceCreator<A> = (set, get) => ({ save() { set({ id: get().id }); } });",
  ],
  [
    "Name the port first",
    `${RoomApp}/services/InlinePortService.ts`,
    `export const createA: ServiceCreator<A> = () => ({ save() { container.get("IRoomRepository").listRooms(); } });`,
  ],
  [
    "Set it inside a try whose finally",
    `${RoomApp}/services/LoadingFlagService.ts`,
    "export const createA: ServiceCreator<A> = (set) => ({\n  async load() {\n    set({ isRoomsLoading: true });\n    await read();\n    set({ isRoomsLoading: false });\n  },\n});",
  ],
  [
    "Set it inside a try whose finally",
    `${RoomApp}/services/UpdaterFlagService.ts`,
    "export const createA: ServiceCreator<A> = (set) => ({\n  submit() {\n    set((state) => ({ rooms: state.rooms, isRoomBusy: true }));\n  },\n});",
  ],
  [
    "A service never imports another one",
    `${RoomApp}/services/SiblingService.ts`,
    `import type { A } from "~/modules/videos/client/app/services/CatalogueService";\nexport type B = A;`,
  ],
  [
    "A service never imports another one",
    `${RoomApp}/services/NeighborService.ts`,
    `import type { A } from "./RoomService";\nexport type B = A;`,
  ],
  [
    "Entities, repositories and gateways sit below",
    `${RoomApp}/repositories/ApiStoreRepository.ts`,
    `import "~/client/shared/container";`,
  ],
  [
    "Entities, repositories and gateways sit below",
    `${RoomApp}/entities/RoomDraft.ts`,
    `import "~/modules/rooms/client/app/services/RoomService";`,
  ],
  [
    "noRestrictedGlobals",
    `${RoomApp}/services/BrowserService.ts`,
    "export function f() { return window.location.href; }",
  ],
  [
    "their copy included",
    `${RoomApp}/services/CopyService.ts`,
    `import "~/client/shared/i18n/dictionary";`,
  ],
  [
    "useFilenamingConvention",
    `${RoomApp}/services/RoomStore.ts`,
    "export const a = 1;",
  ],
  [
    "useFilenamingConvention",
    `${RoomApp}/repositories/RoomRepository.ts`,
    "export const a = 1;",
  ],
  [
    "useFilenamingConvention",
    `${RoomApp}/entities/room-draft.ts`,
    "export const a = 1;",
  ],
  [
    "noStaticOnlyClass",
    "src/modules/rooms/domain/static-only.ts",
    "export class A { static b() { return 1; } }",
  ],
  ["useConst", "src/modules/rooms/domain/let.ts", "let a = 1;\nexport { a };"],
  [
    "useNamingConvention",
    "src/modules/rooms/domain/shouted.ts",
    "export const MAX_ROOMS = Number(12);",
  ],
  [
    "A constant of the module is in PascalCase",
    "src/modules/rooms/domain/constant.ts",
    "export const maxRooms = 12;",
  ],
  [
    "A constant of the module is in PascalCase",
    "src/modules/rooms/domain/constant-list.ts",
    `const medals = ["gold", "silver"] satisfies string[];\nexport const best = medals.at(0);`,
  ],
  [
    "A constant of the module is in PascalCase",
    "src/modules/rooms/domain/constant-sum.ts",
    "export const maxBytes = 1024 * 1024;",
  ],
  [
    "A member of a closed set is in PascalCase",
    "src/modules/rooms/domain/member.ts",
    `export const Side = { left: "left", Right: "right" } as const;\nexport type Side = ValueOf<typeof Side>;`,
  ],
  [
    "Leave no empty line between the members",
    "src/modules/rooms/domain/spaced.ts",
    "export const Limits = {\n  rooms: 1,\n\n  players: 2,\n};",
  ],
  [
    "Declare a shape with type",
    "src/modules/rooms/domain/interface.ts",
    "export interface A { b: string }",
  ],
  [
    "Declare a shape with type",
    "tests/support/interface.ts",
    "export interface A extends B { c: string }",
  ],
  [
    "A function with a name is a function declaration",
    `${RoomScreen}/TypedArrow.tsx`,
    "export const onSave: SubmitEventHandler = (event) => event.preventDefault();",
  ],
  [
    "Check it with an if before you call it",
    `${Rooms}/services/optional-call.service.ts`,
    "export function f(a: A) { a.onProgress?.(1); }",
  ],
  [
    "Import a file of the same folder with ./",
    `${Rooms}/services/sibling.service.ts`,
    `import "~/modules/rooms/server/services/room.service";`,
  ],
  [
    "A payload has one schema",
    "src/modules/rooms/contracts/http/handwritten.ts",
    "export type RoomResponseDTO = { id: string };",
  ],
  [
    "A repository has no base class",
    `${Rooms}/repositories/base.repository.ts`,
    "export class RoomRepository extends CrudRepository {}",
  ],
  [
    "No clock and no chance",
    `${Rooms}/services/clock.service.ts`,
    "export function f() { return new Date(); }",
  ],
  [
    "Fail with a ValidationException",
    "src/modules/rooms/domain/plain-error.ts",
    `export function f() { throw new Error("broken"); }`,
  ],
  [
    "noRestrictedGlobals",
    `${Rooms}/services/timer.service.ts`,
    "export function f() { return setTimeout(run, 1); }",
  ],
  [
    "Only a gateway or a util touches the system",
    `${Rooms}/controllers/file.controller.ts`,
    `import "node:fs";`,
  ],
  [
    "Only a gateway or a util touches the system",
    `${Rooms}/repositories/file.repository.ts`,
    `import "node:fs";`,
  ],
  [
    "Query by role, label or visible text",
    "tests/client/rooms/ClassName.test.tsx",
    `container.querySelector("li .room-row");`,
  ],
  [
    "Query by role, label or visible text",
    "tests/client/rooms/ClassNames.test.tsx",
    `container.getElementsByClassName("room-row");`,
  ],
  [
    "A closed set of ours",
    `${RoomScreen}/Union.tsx`,
    `export type P = { side?: "left" | "right" };`,
  ],
  [
    "Select one value for each useApp",
    `${RoomScreen}/WholeSelector.tsx`,
    "export function A() { return useApp((state) => state).rooms.length; }",
  ],
  [
    "Select one value for each useApp",
    `${RoomScreen}/ObjectSelector.tsx`,
    "export function A() { return useApp((state) => ({ a: state.rooms })).a.length; }",
  ],
  [
    "through an action of a service",
    `${RoomScreen}/Write.tsx`,
    "export function A() { return <Button onClick={() => useApp.setState({ rooms: [] })} />; }",
  ],
  [
    "Name a handler",
    `${RoomScreen}/HandlerName.tsx`,
    "export function A() {\n  function handleSave() {}\n\n  return <Button onClick={handleSave} />;\n}",
  ],
  [
    "Leave a blank line before the return",
    `${RoomScreen}/TightReturn.tsx`,
    "export function A() {\n  const t = useDictionary();\n  return <p>{t.a}</p>;\n}",
  ],
  [
    "variables come before functions",
    `${RoomScreen}/LateVariable.tsx`,
    "export function A() {\n  function onSave() {}\n\n  const t = useDictionary();\n\n  return <p onClick={onSave}>{t.a}</p>;\n}",
  ],
  [
    "effects come last",
    `${RoomScreen}/EarlyEffect.tsx`,
    "export function A() {\n  useEffect(() => {\n    load();\n  }, []);\n\n  function onSave() {}\n\n  return <p onClick={onSave} />;\n}",
  ],
  [
    "Leave no empty line inside JSX",
    `${RoomScreen}/EmptyLine.tsx`,
    "export function A() {\n  return (\n    <>\n      <i />\n\n      <b />\n    </>\n  );\n}",
  ],
  [
    "With nothing to render on one side",
    `${RoomScreen}/EmptyBranch.tsx`,
    "export function A(p: P) { return <p>{p.isShown ? <i /> : undefined}</p>; }",
  ],
  [
    "React Compiler memoizes",
    `${RoomScreen}/Memo.tsx`,
    "export function A(p: P) { return <p>{useMemo(() => count(p), [p])}</p>; }",
  ],
  [
    "Select one value for each useApp",
    `${RoomScreen}/BlockSelector.tsx`,
    "export function A() { return useApp((state) => { const { rooms } = state; return { rooms }; }).rooms.length; }",
  ],
  [
    "A view selects what it renders",
    "src/modules/rooms/client/routes/WholeStore.tsx",
    "export function A() { return <p>{useApp().rooms.length}</p>; }",
  ],
  [
    "A view selects what it renders",
    "src/client/shared/hooks/useWholeStore.ts",
    "export function useWholeStore() { return useApp().rooms; }",
  ],
  [
    "Set it inside a try whose finally clears it",
    `${RoomApp}/services/LateFlagService.ts`,
    "export async function f(set: Set) { try { await run(); } catch { set({ isRoomBusy: true }); } finally { stop(); } }",
  ],
  [
    "The service comes first",
    `${RoomApp}/services/WrappedService.ts`,
    "function _run() {}\n\nexport const createWrappedService:\n  ServiceCreator<WrappedService> = () => ({ run() { _run(); } });",
  ],
  [
    "Import a file of the same folder",
    "src/entry.ts",
    `import { a } from "~/routes";\nexport const b = a;`,
  ],
  ...[
    `new Map([["ArrowLeft", 5]])`,
    `new Set(["node"])`,
    "z.object({ code: z.string() })",
    "Array.from({ length: 3 })",
  ].map(
    (source, index): Fixture => [
      "A constant of the module",
      `src/modules/rooms/domain/table-${index}.ts`,
      `const table = ${source};\nexport const Table = table;`,
    ],
  ),
  [
    "What sits beside a screen is private",
    "src/modules/rooms/client/screens/HomeScreen/Borrowed.tsx",
    `import "~/modules/rooms/client/screens/RoomScreen/JoinForm";`,
  ],
];

const ForbiddenImports: [message: string, folder: string, paths: string[]][] = [
  ...[
    "src",
    "src/server/shared/errors",
    "src/server/shared/http/middleware",
    `${Rooms}/controllers`,
    `${RoomApp}/services`,
    "src/client/mock",
    "src/client/routes",
  ].map((folder): [string, string, string[]] => [
    "Use ~/ across",
    folder,
    ["../b"],
  ]),
  ["never reach production code", "src", ["~/client/mock/db"]],
  ["never reach production code", "src/client/libs", ["~/client/mock/db"]],
  ["never reach production code", RoomScreen, ["~/client/mock/db"]],
  ["never reach production code", "src/client/shared/container", ["./dev"]],
  [
    "never reach production code",
    `${RoomApp}/repositories`,
    ["./TestRoomRepository"],
  ],
  ["through HTTP", "src/client/libs", ["~/server/server"]],
  ["through HTTP", "src/client/mock", ["~/server/server"]],
  ["through HTTP", RoomScreen, ["~/server/server"]],
  ["acts through useApp", RoomScreen, ["~/client/libs/container/container"]],
  [
    "never imports the client",
    "src/server/shared/http/middleware",
    ["~/client/shared/stores/app"],
  ],
  [
    "free of React",
    `${RoomApp}/services`,
    [
      "@tanstack/react-router",
      "react-dom",
      "react-dom/client",
      "react/jsx-runtime",
      "~/modules/rooms/client/routes/room",
      "~/client/shared/components/ListEmptyState",
      "~/modules/rooms/client/screens/RoomScreen",
    ],
  ],
  [
    "container picks the adapter",
    `${RoomApp}/services`,
    ["~/client/shared/app/gateways/CookiePrefsGateway"],
  ],
  [
    "has no I/O of its own",
    `${Rooms}/services`,
    ["node:crypto", "node:fs/promises"],
  ],
  [
    "Depend on the gateway interface",
    `${Rooms}/repositories`,
    ["~/modules/chat/server/gateways/acme.catalogue"],
  ],
];

for (const [message, folder, paths] of ForbiddenImports) {
  for (const [index, imported] of paths.entries()) {
    const name = message.replace(/\W+/g, "-").toLowerCase();
    Bad.push([
      message,
      `${folder}/${name}-${index}.ts`,
      `import "${imported}";`,
    ]);
  }
}

const Good: [file: string, source: string][] = [
  [
    `${RoomScreen}/ScalarSelector.tsx`,
    `export function A() { return useApp((state) => (state.room?.code ?? "")); }`,
  ],
  [
    `${RoomApp}/services/RetriedService.ts`,
    "export async function f(set: Set) { try { await run(); } catch { try { set({ isRoomBusy: true }); } finally { set({ isRoomBusy: false }); } } }",
  ],
  [
    `${RoomApp}/services/NestedService.ts`,
    "export const createNestedService: ServiceCreator<NestedService> = () => ({ run() { _run(createNestedService); } });\n\nfunction _run(create: ServiceCreator<NestedService>) { create(); }",
  ],
  [
    "src/modules/rooms/domain/runtime-values.ts",
    "const items = [\n  ...first(),\n  ...second(),\n];\nconst seen = new Map();\nconst room = read() as Room;\nexport const All = { items, seen, room };",
  ],
  [
    "infra/scripts/runtime-values.ts",
    `const runs = { ui: readResult("ui") };\nconsole.log(runs);`,
  ],
  [
    "src/modules/rooms/domain/blank-lines.ts",
    "export const Help = {\n  text: `Hello,\n\nworld`,\n  run() {\n    call(\n      1,\n\n      2,\n    );\n  },\n};",
  ],
  [
    "src/modules/rooms/client/components/Menu.tsx",
    `import { useState } from "react";\nexport const a = useState;`,
  ],
  [
    "src/modules/rooms/domain/picked.ts",
    `export type Named = Pick<Room, "id" | "name">;`,
  ],
  ["src/modules/rooms/domain/fine.ts", "export const a = undefined;"],
  [
    "src/modules/rooms/domain/given-time.ts",
    "export function a(now: number) { return new Date(now); }",
  ],
  [
    "tests/domain/rooms/awaited.test.ts",
    `test("a", async () => { await expect(run()).rejects.toThrow(); });`,
  ],
  [
    `${Rooms}/services/fine.service.ts`,
    `import "~/modules/videos/server/services/video.service";\nimport "~/modules/videos/server/gateways/catalogue";\nimport "./other.service";`,
  ],
  [
    "src/modules/videos/server/gateways/acme.catalogue.ts",
    `import type { CatalogueGateway } from "./catalogue";\nexport type A = CatalogueGateway;`,
  ],
  [
    `${Rooms}/controllers/web-handled.controller.ts`,
    "export const f = handle(RoomEndpoints.get, async ({ params }) => service.get(params.roomId));",
  ],
  [
    "src/modules/videos/server/gateways/acme.voice.ts",
    `import type { Voice } from "./voice";\nexport type A = Voice;`,
  ],
  [
    `${RoomApp}/services/TypedService.ts`,
    `import type { ServiceCreator } from "~/client/shared/stores/app";\nexport type A = ServiceCreator<string>;`,
  ],
  [
    `${Rooms}/controllers/web-parsed.controller.ts`,
    "export function f({ params }: A) { return service.get(z.uuid().parse(params.roomId)); }",
  ],
  [
    `${RoomApp}/repositories/TestFineRepository.ts`,
    `import "~/client/mock/db";`,
  ],
  [
    `${RoomApp}/gateways/StorageFineGateway.ts`,
    `export function read() { return localStorage.getItem("a"); }`,
  ],
  [
    "src/client/shared/container/dev.ts",
    `import "~/modules/rooms/client/app/repositories/TestRoomRepository";`,
  ],
  [
    `${RoomScreen}/Fine.tsx`,
    `import { useApp } from "~/client/shared/stores/app";\nexport function A() { return <p className="bg-primary text-primary-foreground border-line/25">{useApp((state) => state.rooms).length}</p>; }`,
  ],
  [
    `${RoomApp}/services/HelperService.ts`,
    "export const createA: ServiceCreator<A> = (set) => {\n  const requests = { latest: 0 };\n\n  return {\n    next(ids) {\n      return ids.map((id) => _next(set, requests, id));\n    },\n  };\n};\n\nfunction _next(set: SetOwn<A>, requests: Requests, id: string) {\n  requests.latest += 1;\n  set({ id, latest: requests.latest });\n}",
  ],
  [
    `${RoomApp}/services/LoadingService.ts`,
    `export const createA: ServiceCreator<A> = (set, get) => ({\n  async load() {\n    const { roomId } = get();\n    try {\n      set({ isRoomsLoading: true });\n      const roomRepository = container.get("IRoomRepository");\n      await roomRepository.previewRoom(roomId);\n    } finally {\n      set({ isRoomsLoading: false });\n    }\n  },\n});`,
  ],
  [
    `${Rooms}/services/lexical.service.ts`,
    "export class A {\n  run() {\n    return this.gateway.open({ onRead: () => this.read() });\n  }\n}",
  ],
  [
    "src/modules/rooms/domain/augmented.ts",
    `export type A = B & { c: string };\ndeclare module "zod" {\n  interface Register { a: string }\n}\ndeclare global {\n  interface Window { b: string }\n}`,
  ],
  [
    "src/modules/rooms/domain/constants.ts",
    `export const MaxRooms = 12;\nexport const Labels = { video: "Video" } as const;\nexport const now = readClock();\nexport const found: string[] = [];\nexport function f() {\n  const local = 1;\n  return local;\n}`,
  ],
  [
    "src/modules/rooms/client/routes/room.tsx",
    `import "~/modules/rooms/client/screens/RoomScreen";`,
  ],
  [
    "tests/client/rooms/Fine.test.tsx",
    `container.querySelector("[data-index='1.5']");`,
  ],
  [
    `${RoomScreen}/Ordered.tsx`,
    "export function A({ isShown }: P) {\n  const load = useApp((state) => state.loadRooms);\n  const width = isShown ? 1 : undefined;\n\n  function onSave() {\n    const next = 1;\n    return next;\n  }\n\n  useEffect(() => {\n    const timer = setTimeout(load, 1);\n    return () => clearTimeout(timer);\n  }, []);\n\n  return (\n    <div tabIndex={width}>\n      {isShown && <Button onClick={onSave} />}\n    </div>\n  );\n}",
  ],
];

let found: Map<string, string[]>;
let directory: string;

beforeAll(() => {
  directory = mkdtempSync(path.join(tmpdir(), "biome-rules-"));
  cpSync(path.join(Root, "infra/biome"), path.join(directory, "infra/biome"), {
    recursive: true,
  });
  cpSync(path.join(Root, "biome.json"), path.join(directory, "biome.json"));
  writeFileSync(path.join(directory, ".gitignore"), "node_modules");
  const fixtures = [
    ...Bad.map(([, file, source]) => [file, source] as const),
    ...Good,
  ];
  for (const [file, source] of fixtures) {
    mkdirSync(path.dirname(path.join(directory, file)), { recursive: true });
    writeFileSync(path.join(directory, file), source);
  }
  const { stdout } = spawnSync(
    path.join(Root, "node_modules/.bin/biome"),
    ["lint", "--reporter=json", "--max-diagnostics=none"],
    { cwd: directory, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  found = new Map();
  for (const { category, severity, message, location } of JSON.parse(stdout)
    .diagnostics) {
    const file = location.path?.file ?? location.path;
    const text =
      typeof message === "string" ? message : JSON.stringify(message);
    found.set(file, [
      ...(found.get(file) ?? []),
      `${category} ${severity} ${text}`,
    ]);
  }
});

afterAll(() => rmSync(directory, { recursive: true, force: true }));

describe("biome.json", () => {
  test.each(Bad)("%s: rejects %s", (rule, file) => {
    expect(found.get(file)?.join("\n") ?? "").toContain(rule);
  });

  test.each(Good)("accepts %s", (file) => {
    expect(found.get(file) ?? []).toEqual([]);
  });

  test("every plugin has a fixture that trips it", () => {
    const { plugins } = JSON.parse(
      readFileSync(path.join(Root, "biome.json"), "utf8"),
    );
    const untested = plugins
      .map((plugin: { path: string }) => plugin.path)
      .filter((file: string) => {
        const source = readFileSync(path.join(Root, file), "utf8");
        const messages = [...source.matchAll(/message ?= ?"([^"]+)"/g)].map(
          ([, message = ""]) => message,
        );
        const isTripped = messages.every((message) =>
          Bad.some(([rule]) => message.includes(rule)),
        );
        return messages.length === 0 || !isTripped;
      });
    expect(untested).toEqual([]);
  });
});
