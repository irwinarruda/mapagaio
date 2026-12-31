import {
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import { toPath } from "~/client/shared/app/gateways/ApiClient";
import { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import type { Profile } from "~/modules/rooms/domain/profile";
import { VideoStatus } from "~/modules/rooms/domain/room-phase";
import { TimeoutSchedulerGateway } from "~/modules/rooms/server/gateways/timeout.scheduler";
import { createServer, type Server } from "~/server/server";
import type { AnalyticsGateway } from "~/server/shared/gateways/analytics";
import type { TurnstileGateway } from "~/server/shared/gateways/turnstile";
import type { Endpoint } from "~/shared/contracts/http/endpoint";
import { createRandom } from "~/tests/support/rooms";

export const origin = "http://localhost:3000";

const live: { server?: Server; failures: unknown[] } = { failures: [] };

vi.mock("~/server/production", () => ({ getServer: () => live.server }));

const answer = createStartHandler(defaultStreamHandler);

/**
 * The real backend in this process: its routes, middleware, services, rules and
 * clock. The timers are vitest's, so a test moves the clock of the server and of
 * the browser together, with `pass`.
 */
export function startBackend({
  analytics = { capture() {} },
  turnstile = {
    async verify() {
      return true;
    },
  },
  turnstileSiteKey = "",
  postHogToken,
}: {
  analytics?: AnalyticsGateway;
  turnstile?: TurnstileGateway;
  turnstileSiteKey?: string;
  postHogToken?: string;
} = {}) {
  live.failures = [];
  live.server = createServer(
    {
      analytics,
      logger: { error: (_, cause) => live.failures.push(cause) },
      scheduler: new TimeoutSchedulerGateway(),
      turnstile,
    },
    { clock: Date.now, random: createRandom(), postHogToken, turnstileSiteKey },
  );
}

export function withBackend() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "Date",
      ],
    });
    startBackend();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    expect(live.failures).toEqual([]);
  });
}

export async function pass(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

export function until(check: () => void) {
  return vi.waitFor(check, { interval: 5, timeout: 3_000 });
}

export async function send(
  method: string,
  path: string,
  { headers, ...init }: RequestInit = {},
) {
  return answer(
    new Request(new URL(path, origin), {
      ...init,
      method,
      headers: { origin, ...Object.fromEntries(new Headers(headers)) },
    }),
  );
}

/** One browser: its cookies, its connection, and the room as it hears it. */
export class Visitor {
  room?: RoomDTO;
  readonly heard: string[] = [];
  cookie = "";
  /** Where the proxy says this browser is. All share one address without it. */
  address = "";
  isOffline = false;
  private readonly connections = new Set<AbortController>();

  constructor(readonly profile: Profile = { name: "Tom", emoji: "🦊" }) {}

  async fetch(path: string, init: RequestInit = {}) {
    if (this.isOffline) throw new TypeError("offline");
    const headers = new Headers(init.headers);
    if (this.cookie) headers.set("cookie", this.cookie);
    if (this.address) headers.set("x-forwarded-for", this.address);
    const response = await send(init.method ?? "GET", path, {
      ...init,
      headers,
    });
    const [saved] = response.headers.getSetCookie();
    if (saved) this.cookie = saved.split(";")[0] ?? "";
    return response;
  }

  ask(endpoint: Endpoint, code = "", body?: unknown) {
    return this.fetch(toPath(endpoint.path, { code }), {
      method: endpoint.method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  }

  async act(endpoint: Endpoint, code = "", body?: unknown) {
    const response = await this.ask(endpoint, code, body);
    if (!response.ok) throw new Error(await response.text());
    return response;
  }

  async open(isSolo = false) {
    const { profile } = this;
    const response = await this.act(RoomEndpoints.create, "", {
      profile,
      isSolo,
    });
    const { code } = RoomEndpoints.create.result?.parse(
      await response.json(),
    ) ?? { code: "" };
    await this.listen(code);
    return code;
  }

  async join(code: string, password?: string) {
    const { profile } = this;
    await this.act(RoomEndpoints.join, code, { profile, password });
    await this.listen(code);
  }

  async listen(code: string) {
    const path = toPath(RoomEndpoints.events.path, { code });
    void this.connect(path, (data) => {
      this.heard.push(data);
      this.room = RoomDTO.parse(JSON.parse(data));
    });
    await until(() => expect(this.room?.code).toBe(code));
  }

  async watchVideo() {
    const { round, code } = this.hear();
    await this.act(RoomEndpoints.reportVideo, code, {
      roundId: round?.id,
      status: VideoStatus.Playing,
    });
  }

  async guess(lat: number, lng: number) {
    const { round, code } = this.hear();
    await this.act(RoomEndpoints.placeGuess, code, {
      lat,
      lng,
      roundId: round?.id,
      isConfirmed: true,
    });
  }

  hear() {
    if (!this.room) throw new Error(`${this.profile.name} hears no room.`);
    return this.room;
  }

  /** Reads a stream to its end. True when the server refused to open it. */
  async connect(
    path: string,
    onData: (data: string) => void,
    connection = new AbortController(),
  ) {
    this.connections.add(connection);
    const { signal } = connection;
    try {
      const response = await this.fetch(path, { signal });
      if (!response.ok || !response.body) return true;
      const reader = response.body.getReader();
      signal.addEventListener("abort", () => void reader.cancel());
      const decoder = new TextDecoder();
      let pending = "";
      for (let next = await reader.read(); !next.done; ) {
        const text = pending + decoder.decode(next.value, { stream: true });
        const events = text.split("\n\n");
        pending = events.pop() ?? "";
        for (const event of events) {
          if (event.startsWith("data: ")) onData(event.slice(6));
        }
        next = await reader.read();
      }
    } finally {
      this.connections.delete(connection);
    }
    return false;
  }

  close() {
    for (const connection of this.connections) connection.abort();
    this.connections.clear();
  }
}
