import { type ChildProcess, spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomPhase, VideoStatus } from "~/modules/rooms/domain/room-phase";
import { TurnstileAction } from "~/shared/contracts/http/turnstile";

const Port = 4310;
const origin = process.env.PINO_URL ?? `http://127.0.0.1:${Port}`;
const Rounds = 3;
const LocalSecret = "play-match-local-secret-key";
const LocalSiteKey = "play-match-local-site-key";

let nextTokenId = 0;

function nextToken(action: TurnstileAction) {
  nextTokenId += 1;
  return `${action}:${nextTokenId}`;
}

function startTurnstileStub() {
  const used = new Set<string>();
  return new Promise<{ server: Server; url: string }>((resolve, reject) => {
    const stub = createServer((req, res) => {
      if (req.method !== "POST" || req.url !== "/turnstile/v0/siteverify") {
        res.statusCode = 404;
        res.end();
        return;
      }
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        const form = new URLSearchParams(Buffer.concat(chunks).toString());
        const secret = form.get("secret") ?? "";
        const token = form.get("response") ?? "";
        const [action, id] = token.split(":");
        const isFresh =
          secret === LocalSecret && Boolean(id) && !used.has(token);
        if (isFresh) used.add(token);
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify(
            isFresh
              ? { success: true, action, hostname: "mapagaio.com" }
              : { success: false },
          ),
        );
      });
    });
    stub.once("error", reject);
    stub.listen(0, "127.0.0.1", () => {
      const { port } = stub.address() as AddressInfo;
      resolve({
        server: stub,
        url: `http://127.0.0.1:${port}/turnstile/v0/siteverify`,
      });
    });
  });
}

class Browser {
  room?: RoomDTO;
  readonly received: string[] = [];
  private cookie = "";
  private stream?: AbortController;
  private failure?: unknown;

  constructor(readonly name: string) {}

  async send(method: string, path: string, body?: unknown) {
    const response = await fetch(`${origin}/api/v1/rooms${path}`, {
      method,
      headers: { cookie: this.cookie, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const [saved] = response.headers.getSetCookie();
    if (saved) this.cookie = saved.split(";")[0] ?? "";
    return response;
  }

  async act(method: string, path: string, body?: unknown) {
    const response = await this.send(method, path, body);
    if (response.ok) return response;
    throw new Error(`${this.name} ${method} ${path}: ${await response.text()}`);
  }

  async join(code: string) {
    await this.act("PUT", `/${code}/me`, {
      profile: this.profile,
      turnstileToken: nextToken(TurnstileAction.JoinRoom),
    });
    await this.listen(code);
  }

  get profile() {
    return { name: this.name, emoji: "🦜" };
  }

  async listen(code: string) {
    this.stream = new AbortController();
    const response = await fetch(`${origin}/api/v1/rooms/${code}/events`, {
      headers: { cookie: this.cookie },
      signal: this.stream.signal,
    });
    if (!response.ok || !response.body) {
      throw new Error(`The stream of ${this.name} answers ${response.status}.`);
    }
    this.read(response.body).catch((error: unknown) => {
      this.failure = error;
    });
    await this.until(`${this.name} hears the room`, () => Boolean(this.room));
  }

  disconnect() {
    this.stream?.abort();
    this.room = undefined;
  }

  async until(what: string, isTrue: (room?: RoomDTO) => boolean) {
    const deadline = Date.now() + 12_000;
    while (!isTrue(this.room)) {
      if (this.failure) throw this.failure;
      if (Date.now() > deadline) {
        throw new Error(`Timed out: ${what}. Phase: ${this.room?.phase}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    console.log(`✓ ${what}`);
  }

  private async read(body: ReadableStream<Uint8Array>) {
    let pending = "";
    const decoder = new TextDecoder();
    try {
      for await (const chunk of body) {
        const events = (
          pending + decoder.decode(chunk, { stream: true })
        ).split("\n\n");
        pending = events.pop() ?? "";
        for (const event of events) {
          if (!event.startsWith("data: ")) continue;
          this.received.push(event);
          this.room = RoomDTO.parse(JSON.parse(event.slice(6)));
        }
      }
    } catch (error) {
      if (!this.stream?.signal.aborted) throw error;
    }
  }
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
  console.log(`✓ ${message}`);
}

async function startServer(verifyUrl: string) {
  const server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(Port),
      HOST: "127.0.0.1",
      POSTHOG_TOKEN: "",
      TURNSTILE_SECRET: LocalSecret,
      TURNSTILE_SITE_KEY: LocalSiteKey,
      TURNSTILE_VERIFY_URL: verifyUrl,
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) break;
    const isUp = await fetch(origin).then(
      ({ ok }) => ok,
      () => false,
    );
    if (isUp && server.exitCode === null) return server;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  server.kill();
  throw new Error(
    `The server did not start. Run bun run build first, and free the port ${Port}.`,
  );
}

async function watch(code: string, players: Browser[], number: number) {
  await Promise.all(
    players.map((player) =>
      player.until(
        `${player.name} gets the video of round ${number}`,
        (room) => room?.roundNumber === number && Boolean(room.round),
      ),
    ),
  );
  for (const player of players) {
    const roundId = player.room?.round?.id;
    const status = VideoStatus.Playing;
    await player.act("PUT", `/${code}/video-report`, { roundId, status });
  }
}

async function guess(code: string, player: Browser, lat: number, lng: number) {
  const roundId = player.room?.round?.id;
  await player.act("PUT", `/${code}/guess`, {
    roundId,
    lat,
    lng,
    isConfirmed: true,
  });
}

function reaches(phase: RoomPhase) {
  return (room?: RoomDTO) => room?.phase === phase;
}

async function play() {
  const ana = new Browser("Ana");
  const bia = new Browser("Bia");
  const caio = new Browser("Caio");
  const dani = new Browser("Dani");

  const refusedWithoutToken = await ana.send("POST", "", {
    profile: ana.profile,
    isSolo: false,
  });
  assert(
    refusedWithoutToken.status === 403,
    "creating a room without Turnstile fails closed",
  );

  const created = await ana.act("POST", "", {
    profile: ana.profile,
    isSolo: false,
    turnstileToken: nextToken(TurnstileAction.CreateRoom),
  });
  const { code } = await created.json();
  await ana.listen(code);
  await bia.join(code);
  await caio.join(code);
  await ana.until("everyone is online", (room) => {
    const online = room?.players.filter(({ isOnline }) => isOnline) ?? [];
    return online.length === 3;
  });

  await bia.act("POST", `/${code}/messages`, { text: "Bora!" });
  await caio.until("the chat arrives", (room) =>
    Boolean(room?.messages.some(({ text }) => text === "Bora!")),
  );
  const refused = await bia.send("POST", `/${code}/match`);
  assert(refused.status === 400, "a guest cannot start the match");

  await ana.act("PUT", `/${code}/options`, {
    ...ana.room?.options,
    rounds: Rounds,
    seconds: 0,
  });
  await ana.act("POST", `/${code}/match`);
  await watch(code, [ana, bia, caio], 1);
  await ana.until("the clock starts", reaches(RoomPhase.Guessing));

  await dani.join(code);
  assert(dani.room?.round, "a late player sees the round under way");
  caio.disconnect();
  await ana.until("a dropped player shows as away", (room) =>
    Boolean(room?.players.some(({ isOnline }) => !isOnline)),
  );
  await caio.listen(code);

  await guess(code, ana, -23, -46);
  await guess(code, bia, 48, 2);
  await guess(code, caio, 35, 139);
  const beforeReveal = [bia, caio, dani].flatMap(({ received }) => received);
  await guess(code, dani, 0, 0);
  await bia.until(
    "the round ends with the last guess",
    reaches(RoomPhase.Reveal),
  );
  const [reveal] = bia.room?.reveals ?? [];
  if (!reveal) throw new Error("The reveal is missing.");
  const { place, credit } = reveal;
  const secrets = [
    place.city.en,
    place.city["pt-BR"],
    credit.title,
    credit.channel,
    `${place.lat}`,
    `${place.lng}`,
  ];
  assert(
    secrets.every((secret) => !beforeReveal.join().includes(secret)),
    "nothing gave the place away before the reveal",
  );
  assert(reveal.results.length === 4, "the reveal shows all four players");

  await ana.act("POST", `/${code}/match/advance`, { phase: RoomPhase.Reveal });
  await watch(code, [ana, bia, caio, dani], 2);
  await ana.act("DELETE", `/${code}/me`);
  await bia.until(
    "the host leaves and another takes over",
    (room) =>
      room?.hostId === room?.meId &&
      room?.players.filter(({ isOnline }) => isOnline).length === 3,
  );
  for (const player of [bia, caio, dani]) await guess(code, player, 10, 10);
  await bia.until("round two ends without the host", reaches(RoomPhase.Reveal));

  const left = bia.room?.players.find(({ name }) => name === "Ana");
  const anaElsewhere = new Browser("Ana");
  await anaElsewhere.join(code);
  const { meId, players: seated } = anaElsewhere.room ?? {};
  const seat = seated?.find(({ id }) => id === meId);
  assert(
    seated?.length === 4 && seat && seat.total === left?.total,
    `the same name in another browser gets its ${seat?.total} points back`,
  );
  const late = await ana.send("POST", `/${code}/messages`, { text: "Oi?" });
  assert(late.status === 403, "the browser that lost the seat cannot use it");
  const everyone = [bia, caio, dani, anaElsewhere];

  await bia.act("POST", `/${code}/match/advance`, { phase: RoomPhase.Reveal });
  await bia.until("round three opens", (room) => room?.roundNumber === 3);
  const failedId = bia.room?.round?.youtubeId;
  for (const player of [bia, caio]) {
    const roundId = bia.room?.round?.id;
    const status = VideoStatus.Failed;
    await player.act("PUT", `/${code}/video-report`, { roundId, status });
  }
  await bia.until(
    "a broken video is replaced in the same round",
    (room) => room?.roundNumber === 3 && room.round?.youtubeId !== failedId,
  );
  await watch(code, everyone, 3);
  for (const player of everyone) await guess(code, player, -10, -60);
  await bia.until("round three ends", reaches(RoomPhase.Reveal));
  await bia.act("POST", `/${code}/match/advance`, { phase: RoomPhase.Reveal });
  await Promise.all(
    everyone.map((player) =>
      player.until(
        `${player.name} sees the ranking`,
        reaches(RoomPhase.Finished),
      ),
    ),
  );
  const rankings = everyone.map(({ room }) =>
    JSON.stringify(room?.players.map(({ name, total }) => [name, total])),
  );
  assert(new Set(rankings).size === 1, `one ranking for all: ${rankings[0]}`);
  for (const player of everyone) player.disconnect();
}

let server: ChildProcess | undefined;
let stub: Server | undefined;
try {
  if (!process.env.PINO_URL) {
    const started = await startTurnstileStub();
    stub = started.server;
    server = await startServer(started.url);
  }
  await play();
} finally {
  server?.kill();
  stub?.close();
}
process.exit();
