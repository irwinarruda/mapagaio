import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import {
  MaxStreamsPerAddress,
  RequestLimits,
} from "~/server/shared/http/utils/request-limits";
import {
  pass,
  send,
  until,
  Visitor,
  withBackend,
} from "~/tests/support/backend";

withBackend();

const profile = { name: "Tom", emoji: "🦊" };
const json = { "Content-Type": "application/json" };

function visitFrom(address: string) {
  const visitor = new Visitor();
  visitor.address = address;
  return visitor;
}

async function readError(response: Response) {
  const { message } = await response.json();
  return `${response.status} ${message}`;
}

function createRoom(visitor: Visitor) {
  return visitor.ask(RoomEndpoints.create, "", { profile, isSolo: false });
}

test("one address opens a few rooms a minute, and others are not held back", async () => {
  const script = visitFrom("203.0.113.7");
  for (let count = 0; count < RequestLimits.newRooms.limit; count += 1) {
    expect((await createRoom(script)).status).toBe(201);
  }
  expect(await readError(await createRoom(script))).toBe(
    "429 too-many-requests",
  );
  expect((await createRoom(visitFrom("203.0.113.8"))).status).toBe(201);
  await pass(RequestLimits.newRooms.windowMs);
  expect((await createRoom(script)).status).toBe(201);
});

test("every address of one IPv6 network counts as the same visitor", async () => {
  for (let count = 0; count < RequestLimits.newRooms.limit; count += 1) {
    const visitor = visitFrom(`2001:db8:0:1::${count + 1}`);
    expect((await createRoom(visitor)).status).toBe(201);
  }
  const sibling = visitFrom("2001:0db8:0000:0001:ffff:ffff:ffff:ffff");
  expect((await createRoom(sibling)).status).toBe(429);
  expect((await createRoom(visitFrom("2001:db8:0:2::1"))).status).toBe(201);
});

test("whoever tries codes at random is soon refused even a right one", async () => {
  const tom = visitFrom("203.0.113.1");
  const code = await tom.open();
  const script = visitFrom("203.0.113.7");
  for (let count = 0; count < RequestLimits.wrongGuesses.limit; count += 1) {
    const missed = await script.ask(RoomEndpoints.preview, "ZZZZZ");
    expect(missed.status).toBe(404);
  }
  expect(await readError(await script.ask(RoomEndpoints.preview, code))).toBe(
    "429 too-many-requests",
  );
  expect((await tom.ask(RoomEndpoints.preview, code)).status).toBe(200);
  await pass(RequestLimits.wrongGuesses.windowMs);
  expect((await script.ask(RoomEndpoints.preview, code)).status).toBe(200);
});

test("whoever tries passwords is refused before finding one", async () => {
  const tom = visitFrom("203.0.113.1");
  const code = await tom.open();
  await tom.act(RoomEndpoints.setSettings, code, { password: "mapa" });
  const script = visitFrom("203.0.113.7");
  const join = (password: string) =>
    script.ask(RoomEndpoints.join, code, { profile, password });
  for (let count = 0; count < RequestLimits.wrongGuesses.limit; count += 1) {
    expect(await readError(await join(`guess ${count}`))).toBe(
      "400 wrong-password",
    );
  }
  expect((await join("mapa")).status).toBe(429);
});

test("a flood of requests from one address is refused, pages included", async () => {
  const script = visitFrom("203.0.113.7");
  for (let count = 0; count < RequestLimits.requests.limit; count += 1) {
    await script.ask(RoomEndpoints.list);
  }
  expect((await script.ask(RoomEndpoints.list)).status).toBe(429);
  expect((await script.fetch("/")).status).toBe(429);
  expect((await visitFrom("203.0.113.8").ask(RoomEndpoints.list)).status).toBe(
    200,
  );
  await pass(RequestLimits.requests.windowMs);
  expect((await script.ask(RoomEndpoints.list)).status).toBe(200);
});

test("one address holds a limited number of streams, and a closed one frees its place", async () => {
  const tom = visitFrom("203.0.113.1");
  const code = await tom.open();
  const path = `/api/v1/rooms/${code}/events`;
  const missed = await tom.fetch("/api/v1/rooms/ZZZZZ/events");
  expect(missed.status).toBe(404);
  let heard = 0;
  const last = new AbortController();
  for (let count = 2; count < MaxStreamsPerAddress; count += 1) {
    void tom.connect(path, () => {});
  }
  void tom.connect(path, () => (heard += 1), last);
  await until(() => expect(heard).toBeGreaterThan(0));
  expect(await readError(await tom.fetch(path))).toBe("429 too-many-requests");
  const neighbor = visitFrom("203.0.113.2");
  await neighbor.join(code);

  last.abort();
  const { status, body } = await tom.fetch(path);
  expect(status).toBe(200);
  await body?.cancel();
  neighbor.close();
  tom.close();
});

test("a command sent by another site is refused", async () => {
  const body = JSON.stringify({ profile, isSolo: false });
  for (const site of ["cross-site", "same-site"]) {
    const refused = await send("POST", "/api/v1/rooms", {
      body,
      headers: { ...json, "Sec-Fetch-Site": site },
    });
    expect(await readError(refused)).toBe("403 cross-site");
  }
  const own = await send("POST", "/api/v1/rooms", {
    body,
    headers: { ...json, "Sec-Fetch-Site": "same-origin" },
  });
  expect(own.status).toBe(201);
});

test("a session the server did not write is no seat, and is replaced", async () => {
  const body = JSON.stringify({ profile, isSolo: false });
  for (const forged of ["short", "a b c d e f g h i j", "x".repeat(200)]) {
    const cookie = `mapagaio-session=${forged}`;
    const created = await send("POST", "/api/v1/rooms", {
      body,
      headers: { ...json, cookie },
    });
    expect(created.headers.get("set-cookie")).toMatch(
      /^mapagaio-session=[\w-]{36};/,
    );
    const { code } = await created.json();
    const asked = await send("DELETE", `/api/v1/rooms/${code}/me`, {
      headers: { cookie },
    });
    expect(await readError(asked)).toBe("401 not-a-player");
  }
});
