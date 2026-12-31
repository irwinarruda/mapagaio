import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { RoomTiming } from "~/modules/rooms/domain/room";
import {
  CloudflareTurnstileGateway,
  DefaultTurnstileHostnames,
} from "~/server/shared/gateways/cloudflare.turnstile";
import { TurnstileAction } from "~/shared/contracts/http/turnstile";
import {
  pass,
  startBackend,
  Visitor,
  withBackend,
} from "~/tests/support/backend";

withBackend();

const profile = { name: "Tom", emoji: "🦊" };
const Secret = "prod-secret-for-integration-test";
const SiteKey = "0x4AAAAAAAProdSiteKeyForTest";

function withRealTurnstile() {
  const used = new Set<string>();
  const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const form = new URLSearchParams(String(init?.body ?? ""));
    const token = form.get("response") ?? "";
    const secret = form.get("secret") ?? "";
    const [action, id] = token.split(":");
    const isFresh = secret === Secret && Boolean(id) && !used.has(token);
    if (isFresh) used.add(token);
    return new Response(
      JSON.stringify(
        isFresh
          ? { success: true, action, hostname: "mapagaio.com" }
          : { success: false },
      ),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as unknown as typeof fetch;

  startBackend({
    turnstile: new CloudflareTurnstileGateway({
      secret: Secret,
      hostnames: DefaultTurnstileHostnames,
      fetcher,
    }),
    turnstileSiteKey: SiteKey,
  });
  return { fetcher };
}

test("creating a room (multiplayer and solo) requires a valid single-use create-room token", async () => {
  const { fetcher } = withRealTurnstile();
  const tom = new Visitor();

  const missing = await tom.ask(RoomEndpoints.create, "", {
    profile,
    isSolo: false,
  });
  expect(missing.status).toBe(403);
  expect((await missing.json()).message).toBe("captcha-failed");
  expect(tom.cookie).toBe("");
  expect(fetcher).not.toHaveBeenCalled();

  const wrongAction = await tom.ask(RoomEndpoints.create, "", {
    profile,
    isSolo: false,
    turnstileToken: `${TurnstileAction.JoinRoom}:1`,
  });
  expect(wrongAction.status).toBe(403);

  const created = await tom.ask(RoomEndpoints.create, "", {
    profile,
    isSolo: false,
    turnstileToken: `${TurnstileAction.CreateRoom}:2`,
  });
  expect(created.status).toBe(201);

  const reused = await tom.ask(RoomEndpoints.create, "", {
    profile,
    isSolo: true,
    turnstileToken: `${TurnstileAction.CreateRoom}:2`,
  });
  expect(reused.status).toBe(403);

  const soloMissing = await tom.ask(RoomEndpoints.create, "", {
    profile,
    isSolo: true,
  });
  expect(soloMissing.status).toBe(403);

  const solo = await tom.ask(RoomEndpoints.create, "", {
    profile,
    isSolo: true,
    turnstileToken: `${TurnstileAction.CreateRoom}:3`,
  });
  expect(solo.status).toBe(201);
});

test("joining requires a fresh join-room token on retries, but returning players and chat do not", async () => {
  const { fetcher } = withRealTurnstile();
  const host = new Visitor({ name: "Host", emoji: "🦜" });
  const created = await host.act(RoomEndpoints.create, "", {
    profile: host.profile,
    isSolo: false,
    turnstileToken: `${TurnstileAction.CreateRoom}:1`,
  });
  const { code } = await created.json();
  await host.listen(code);
  await host.act(RoomEndpoints.setSettings, code, { password: "mapa" });

  const guest = new Visitor({ name: "Ana", emoji: "🦉" });
  const noToken = await guest.ask(RoomEndpoints.join, code, {
    profile: guest.profile,
    password: "mapa",
  });
  expect(noToken.status).toBe(403);

  const wrongPassword = await guest.ask(RoomEndpoints.join, code, {
    profile: guest.profile,
    password: "globo",
    turnstileToken: `${TurnstileAction.JoinRoom}:2`,
  });
  expect(wrongPassword.status).toBe(400);

  const reusedToken = await guest.ask(RoomEndpoints.join, code, {
    profile: guest.profile,
    password: "mapa",
    turnstileToken: `${TurnstileAction.JoinRoom}:2`,
  });
  expect(reusedToken.status).toBe(403);

  const joined = await guest.ask(RoomEndpoints.join, code, {
    profile: guest.profile,
    password: "mapa",
    turnstileToken: `${TurnstileAction.JoinRoom}:3`,
  });
  expect(joined.status).toBe(200);
  await guest.listen(code);

  const callsBeforeChat = (fetcher as ReturnType<typeof vi.fn>).mock.calls
    .length;
  const chat = await guest.ask(RoomEndpoints.sendMessage, code, {
    text: "Oi!",
  });
  expect(chat.status).toBe(200);
  expect((fetcher as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
    callsBeforeChat,
  );

  guest.close();
  await pass(RoomTiming.lobbySeatMs + 100);
  const rejoined = await guest.ask(RoomEndpoints.join, code, {
    profile: guest.profile,
  });
  expect(rejoined.status).toBe(200);
  expect((fetcher as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
    callsBeforeChat,
  );
});

test("runtime site key is served in the page HTML without a build argument", async () => {
  withRealTurnstile();
  const response = await new Visitor().fetch("/", {
    headers: { accept: "text/html" },
  });
  const html = await response.text();
  expect(html).toContain(
    `<meta content="${SiteKey}" name="turnstile-site-key"/>`,
  );
  expect(html).not.toContain(Secret);
});
