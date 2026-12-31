import { gunzipSync } from "node:zlib";
import { Route as TermsRoute } from "~/client/routes/terms";
import { AnalyticsEvent } from "~/client/shared/app/gateways/IAnalyticsGateway";
import { container } from "~/client/shared/container";
import { openApp, see } from "~/tests/support/open-app";

type SentEvent = { event: string; properties: Record<string, unknown> };

const sent: SentEvent[] = [];
const addresses = new Set<string>();

/** What leaves the browser, read where PostHog's library hands it to the network. */
async function listen(address: string, init: RequestInit) {
  addresses.add(new URL(address).origin);
  const body = gunzipSync(new Uint8Array(init.body as ArrayBuffer));
  sent.push(...JSON.parse(body.toString()).batch);
  return Response.json({});
}

async function hear(count: number) {
  await vi.waitFor(() => expect(sent).toHaveLength(count), { timeout: 8_000 });
  return sent;
}

beforeEach(() => {
  sent.length = 0;
  vi.stubGlobal("fetch", listen);
});

afterEach(() => {
  vi.restoreAllMocks();
  history.replaceState({}, "", "/");
});

test("what is counted says nothing about who plays or which room it is", async () => {
  history.replaceState({}, "", "/r/ABCDE?utm_source=friend&fbclid=CLICK");
  vi.spyOn(document, "referrer", "get").mockReturnValue(
    "https://www.mapagaio.com/r/ABCDE?gclid=CLICK",
  );
  const analytics = container.get("IAnalyticsGateway");
  analytics.viewPage();
  analytics.start("phc_test");
  analytics.viewPage();
  analytics.capture(AnalyticsEvent.RoomCreated, { is_solo: true });
  analytics.captureError(new Error(`Broke at ${location.href}`));
  analytics.captureError(
    new Error("No answer from /api/v1/rooms/ABCDE/events"),
  );
  analytics.captureError(new Error("failed for /r/ABCDE, or /R/abcde"));
  await hear(5);

  const inAnyOrder = sent.map(({ event }) => event).sort();
  expect(inAnyOrder).toEqual([
    "$exception",
    "$exception",
    "$exception",
    "$pageview",
    "room_created",
  ]);
  const everything = JSON.stringify(sent);
  expect(everything).not.toMatch(/ABCDE/i);
  expect(everything).not.toContain("CLICK");
  expect(everything).toContain("/api/v1/rooms/:code/events");
  for (const { properties } of sent) {
    expect(properties).toMatchObject({
      $cookieless_mode: true,
      $process_person_profile: false,
      $pathname: "/r/:code",
      $current_url: `${location.origin}/r/:code?utm_source=friend&fbclid=<masked>`,
      $referrer: "https://www.mapagaio.com/r/:code?gclid=<masked>",
      utm_source: "friend",
    });
  }
  expect([...addresses]).toEqual(["https://us.i.posthog.com"]);
  expect(document.cookie).toBe("");
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
}, 15_000);

test("a page left before the library arrives is still the page that was seen", async () => {
  history.replaceState({}, "", "/r/ABCDE?fbclid=CLICK");
  const analytics = container.get("IAnalyticsGateway");
  analytics.start("phc_test");
  analytics.viewPage();
  history.replaceState({}, "", "/terms");
  analytics.viewPage();
  await hear(2);

  expect(sent.map(({ properties }) => properties.$pathname)).toEqual([
    "/r/:code",
    "/terms",
  ]);
  expect(sent[0]?.properties.$current_url).toBe(
    `${location.origin}/r/:code?fbclid=<masked>`,
  );
  expect(JSON.stringify(sent)).not.toMatch(/ABCDE|CLICK/);
}, 15_000);

test("a page that breaks as it opens is reported", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const find = document.querySelector.bind(document);
  vi.spyOn(document, "querySelector").mockImplementation((selector: string) => {
    if (selector !== 'meta[name="posthog-token"]') return find(selector);
    const meta = document.createElement("meta");
    meta.content = "phc_test";
    return meta;
  });
  vi.spyOn(TermsRoute.options, "component").mockImplementation(() => {
    throw new Error("The page broke");
  });
  await openApp("/terms");
  await see("Something broke");
  await vi.waitFor(
    () => expect(JSON.stringify(sent)).toContain("The page broke"),
    { timeout: 8_000 },
  );
  expect(sent.map(({ event }) => event)).toContain("$exception");
}, 15_000);
