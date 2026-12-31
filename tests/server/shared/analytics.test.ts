import { gunzipSync } from "node:zlib";
import { AnalyticsEvent } from "~/server/shared/gateways/analytics";
import { PostHogAnalyticsGateway } from "~/server/shared/gateways/posthog.analytics";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a match reaches PostHog through the host it was given, with nobody behind it", async () => {
  const send = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({ results: {} }),
  );
  vi.stubGlobal("fetch", send);
  const analytics = new PostHogAnalyticsGateway({
    token: "phc_test",
    host: "http://turnstile-proxy:8080",
    logger: { error() {} },
  });
  const match = {
    is_solo: false,
    player_count: 3,
    round_count: 5,
    round_seconds: 60,
    scope: "world",
  };
  analytics.capture(AnalyticsEvent.MatchFinished, match);
  await vi.waitFor(() => expect(send).toHaveBeenCalled());
  const [[url, init] = ["", {}]] = send.mock.calls;
  expect(url).toBe("http://turnstile-proxy:8080/i/v1/analytics/events");
  const body = new Uint8Array(await new Response(init.body).arrayBuffer());
  const { batch } = JSON.parse(gunzipSync(body).toString());
  expect(batch).toEqual([
    expect.objectContaining({
      event: "match_finished",
      distinct_id: expect.stringMatching(/^[\da-f-]{36}$/),
      options: { process_person_profile: false },
      properties: expect.objectContaining({ ...match, $geoip_disable: true }),
    }),
  ]);
});

test("a library that does not load is logged, and the match goes on", async () => {
  vi.doMock("posthog-node", () => ({
    PostHog: class {
      constructor() {
        throw new Error("broken library");
      }
    },
  }));
  const logger = { error: vi.fn() };
  const analytics = new PostHogAnalyticsGateway({ token: "phc_test", logger });
  analytics.capture(AnalyticsEvent.MatchStarted, {
    is_solo: true,
    player_count: 1,
    round_count: 5,
    round_seconds: 60,
    scope: "world",
  });
  await vi.waitFor(() =>
    expect(logger.error).toHaveBeenCalledWith(
      "analytics",
      new Error("broken library"),
    ),
  );
  vi.doUnmock("posthog-node");
});
