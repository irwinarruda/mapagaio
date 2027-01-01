import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import { RoomPhase, VideoStatus } from "~/modules/rooms/domain/room-phase";
import type { Endpoint } from "~/shared/contracts/http/endpoint";
import { send, Visitor, withBackend } from "~/tests/support/backend";

withBackend();

type Command = Exclude<
  keyof typeof RoomEndpoints,
  "create" | "list" | "preview"
>;

const profile = { name: "Tom", emoji: "🦊" };
const bodies: Record<Command, unknown> = {
  events: undefined,
  join: { profile },
  leave: undefined,
  giveUpSeat: undefined,
  setOptions: DefaultMatchOptions,
  setSettings: { hasChat: false },
  sendMessage: { text: "Oi" },
  start: undefined,
  advance: { phase: RoomPhase.Reveal },
  placeGuess: { lat: 0, lng: 0, roundId: 1, isConfirmed: true },
  reportVideo: { roundId: 1, status: VideoStatus.Playing },
};
const commands = Object.entries(bodies).map(([name, body]) => ({
  name,
  body,
  endpoint: RoomEndpoints[name as Command] as Endpoint,
}));
const seated = commands.filter(({ name }) => name !== "join");
const withBody = commands.filter(({ endpoint }) => endpoint.body);

async function readError(response: Response) {
  const { message } = await response.json();
  return `${response.status} ${message}`;
}

test.each(seated)(
  "$name is refused to who has no seat",
  async ({ endpoint, body }) => {
    const code = await new Visitor().open();
    const visitor = new Visitor();
    expect(await readError(await visitor.ask(endpoint, code, body))).toBe(
      "401 not-a-player",
    );
    await visitor.open();
    expect(await readError(await visitor.ask(endpoint, code, body))).toBe(
      "403 not-a-player",
    );
  },
);

test.each(commands)(
  "$name says when the room or its code is wrong",
  async ({ endpoint, body }) => {
    const tom = new Visitor();
    await tom.open();
    expect(await readError(await tom.ask(endpoint, "ZZZZZ", body))).toBe(
      "404 room-not-found",
    );
    expect((await tom.ask(endpoint, "nope", body)).status).toBe(400);
  },
);

test.each(withBody)(
  "$name refuses a body it does not know",
  async ({ endpoint }) => {
    const tom = new Visitor();
    const code = await tom.open();
    const path = endpoint.path.replace("$code", code);
    const json = { "Content-Type": "application/json" };
    const { method } = endpoint;
    const statuses = [];
    for (const init of [
      { headers: json, body: JSON.stringify({ lat: "north" }) },
      { headers: json, body: "{" },
      { headers: { "Content-Type": "text/plain" }, body: "{}" },
      { headers: json, body: JSON.stringify({ text: "a".repeat(5_000) }) },
    ]) {
      statuses.push((await tom.fetch(path, { method, ...init })).status);
    }
    expect(statuses).toEqual(
      endpoint === RoomEndpoints.setSettings
        ? [200, 400, 415, 413]
        : [400, 400, 415, 413],
    );
  },
);

test("a request with a wrong field is told which one and why", async () => {
  const tom = new Visitor();
  const code = await tom.open();
  const refused = await tom.ask(RoomEndpoints.setOptions, code, {
    ...DefaultMatchOptions,
    movements: [],
  });
  expect((await refused.json()).details.issues).toEqual([
    {
      code: "too_small",
      message: "Too small: expected array to have >=1 items",
      path: ["movements"],
    },
  ]);
});

test.each([
  ["setOptions", DefaultMatchOptions],
  ["setSettings", { hasChat: false }],
  ["start", undefined],
  ["advance", { phase: RoomPhase.Lobby }],
] as const)("%s is the host's alone", async (name, body) => {
  const tom = new Visitor();
  const code = await tom.open();
  const ana = new Visitor({ name: "Ana", emoji: "🦜" });
  await ana.join(code);
  expect(await readError(await ana.ask(RoomEndpoints[name], code, body))).toBe(
    "400 host-only",
  );
});

test("a room is not created from a body it does not know, nor seen by a wrong code", async () => {
  const tom = new Visitor();
  const nameless = { profile: { ...profile, name: "" }, isSolo: false };
  const { create, preview } = RoomEndpoints;
  expect((await tom.ask(create, "", nameless)).status).toBe(400);
  expect((await tom.ask(preview, "nope")).status).toBe(400);
  expect(await readError(await tom.ask(preview, "ZZZZZ"))).toBe(
    "404 room-not-found",
  );
});

test("a seat is a cookie no script reads, kept for a month", async () => {
  const body = JSON.stringify({ profile, isSolo: false });
  const headers = { "Content-Type": "application/json" };
  const plain = await send("POST", "/api/v1/rooms", { body, headers });
  expect(plain.status).toBe(201);
  expect(plain.headers.get("set-cookie")).toMatch(
    /^mapagaio-session=[\w-]{36}; HttpOnly; Path=\/; Max-Age=2592000; SameSite=Lax$/,
  );
  const secure = await send("POST", "/api/v1/rooms", {
    body,
    headers: { ...headers, "X-Forwarded-Proto": "https" },
  });
  expect(secure.headers.get("set-cookie")).toContain("; Secure");
});

test("someone outside learns who is in, and neither the password nor an id", async () => {
  const tom = new Visitor();
  const code = await tom.open();
  await tom.act(RoomEndpoints.setSettings, code, {
    password: "mapa",
    isPublic: true,
  });
  const preview = await new Visitor().ask(RoomEndpoints.preview, code);
  expect(await preview.json()).toEqual({
    isMember: false,
    asksPassword: true,
    isPlaying: false,
    players: [{ ...profile, isOnline: true }],
  });
  const list = await (await new Visitor().ask(RoomEndpoints.list)).text();
  expect(list).toContain('"hasPassword":true');
  expect(list).not.toContain("mapa");
  expect(list).not.toContain(tom.hear().meId);
});

test("the stream is one no cache or proxy may hold back", async () => {
  const tom = new Visitor();
  const code = await tom.open();
  const connection = new AbortController();
  const { headers, body } = await tom.fetch(`/api/v1/rooms/${code}/events`, {
    signal: connection.signal,
  });
  expect(headers.get("content-type")).toBe("text/event-stream");
  expect(headers.get("cache-control")).toBe("no-store, no-transform");
  expect(headers.get("x-accel-buffering")).toBe("no");
  connection.abort();
  await body?.cancel();
});
