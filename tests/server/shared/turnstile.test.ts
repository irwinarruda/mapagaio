import {
  CloudflareTurnstileGateway,
  DefaultTurnstileHostnames,
  isCloudflareTestKey,
} from "~/server/shared/gateways/cloudflare.turnstile";
import { TurnstileAction } from "~/shared/contracts/http/turnstile";

const ProdSecret = "prod-secret-key-not-cloudflare-dummy";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("detects Cloudflare official dummy site and secret keys", () => {
  for (const key of [
    "1x00000000000000000000AA",
    "2x00000000000000000000AB",
    "1x00000000000000000000BB",
    "2x00000000000000000000BB",
    "3x00000000000000000000FF",
    "1x0000000000000000000000000000000AA",
    "2x0000000000000000000000000000000AA",
    "3x0000000000000000000000000000000AA",
  ]) {
    expect(isCloudflareTestKey(key), key).toBe(true);
  }
  expect(isCloudflareTestKey("0x4AAAAAAAbCdEfGhIjKlMnOpQrStUv")).toBe(false);
});

test("accepts a valid token with matching action and approved hostname", async () => {
  const fetcher = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const form = new URLSearchParams(String(init?.body ?? ""));
    expect(form.get("secret")).toBe(ProdSecret);
    expect(form.get("response")).toBe("valid-token");
    expect(form.get("remoteip")).toBe("203.0.113.5");
    return jsonResponse({
      success: true,
      action: TurnstileAction.CreateRoom,
      hostname: "mapagaio.com",
    });
  }) as unknown as typeof fetch;

  const gateway = new CloudflareTurnstileGateway({
    secret: ProdSecret,
    hostnames: DefaultTurnstileHostnames,
    fetcher,
  });

  await expect(
    gateway.verify({
      token: "valid-token",
      action: TurnstileAction.CreateRoom,
      remoteIp: "203.0.113.5",
    }),
  ).resolves.toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test("fails closed without calling Cloudflare when token, secret, or test key is invalid", async () => {
  const fetcher = vi.fn() as unknown as typeof fetch;
  const prod = new CloudflareTurnstileGateway({
    secret: ProdSecret,
    hostnames: DefaultTurnstileHostnames,
    fetcher,
  });
  expect(
    await prod.verify({ token: undefined, action: TurnstileAction.CreateRoom }),
  ).toBe(false);
  expect(
    await prod.verify({ token: "   ", action: TurnstileAction.CreateRoom }),
  ).toBe(false);

  const missingSecret = new CloudflareTurnstileGateway({
    secret: "",
    hostnames: DefaultTurnstileHostnames,
    fetcher,
  });
  expect(
    await missingSecret.verify({
      token: "valid-token",
      action: TurnstileAction.CreateRoom,
    }),
  ).toBe(false);

  const prodTestKey = new CloudflareTurnstileGateway({
    secret: "1x0000000000000000000000000000000AA",
    hostnames: DefaultTurnstileHostnames,
    allowTestKeys: false,
    fetcher,
  });
  expect(
    await prodTestKey.verify({
      token: "valid-token",
      action: TurnstileAction.CreateRoom,
    }),
  ).toBe(false);
  expect(fetcher).not.toHaveBeenCalled();
});

test("rejects mismatched action, unapproved hostname, failure, HTTP error, and network error", async () => {
  const cases = [
    jsonResponse({
      success: false,
      action: TurnstileAction.CreateRoom,
      hostname: "mapagaio.com",
    }),
    jsonResponse({
      success: true,
      action: TurnstileAction.JoinRoom,
      hostname: "mapagaio.com",
    }),
    jsonResponse({
      success: true,
      action: TurnstileAction.CreateRoom,
      hostname: "evil.example.com",
    }),
    jsonResponse({
      success: true,
      action: TurnstileAction.CreateRoom,
      hostname: "example.com",
    }),
    jsonResponse({ success: true, action: TurnstileAction.CreateRoom }),
    jsonResponse({ success: true }, 502),
    new Response("not-json", { status: 200 }),
  ];

  for (const response of cases) {
    const gateway = new CloudflareTurnstileGateway({
      secret: ProdSecret,
      hostnames: DefaultTurnstileHostnames,
      fetcher: vi.fn(async () => response) as unknown as typeof fetch,
    });
    expect(
      await gateway.verify({
        token: "token",
        action: TurnstileAction.CreateRoom,
      }),
    ).toBe(false);
  }

  const logger = { error: vi.fn() };
  const failing = new CloudflareTurnstileGateway({
    secret: ProdSecret,
    hostnames: DefaultTurnstileHostnames,
    fetcher: vi.fn(async () => {
      throw new DOMException("Timed out", "TimeoutError");
    }) as unknown as typeof fetch,
    logger,
  });
  expect(
    await failing.verify({
      token: "token",
      action: TurnstileAction.CreateRoom,
    }),
  ).toBe(false);
  expect(logger.error).toHaveBeenCalledWith(
    "turnstile-verify",
    expect.any(DOMException),
  );
});
