import { startBackend, Visitor, withBackend } from "~/tests/support/backend";

withBackend();

test("a page comes in the visitor's language, whole and locked down", async () => {
  const visitor = new Visitor();
  const english = await visitor.fetch("/", {
    headers: { accept: "text/html", "accept-language": "en-US" },
  });
  const page = await english.text();
  expect(page).toContain('<html lang="en"');
  expect(page).toContain("Where in the world is this?");
  expect(english.headers.get("content-security-policy")).toContain(
    "default-src 'self'",
  );
  expect(english.headers.get("x-frame-options")).toBe("DENY");

  const portuguese = await visitor.fetch("/", {
    headers: { accept: "text/html", "accept-language": "pt-BR" },
  });
  expect(await portuguese.text()).toContain('<html lang="pt-BR"');
});

test("a link with a code in small letters leads to the room", async () => {
  const visitor = new Visitor();
  const response = await visitor.fetch("/r/abcde", {
    headers: { accept: "text/html" },
  });
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toContain("/r/ABCDE");
});

test("an address that is nothing answers 404", async () => {
  const response = await new Visitor().fetch("/api/v1/nothing", {
    headers: { accept: "text/html" },
  });
  expect(response.status).toBe(404);
});

test("a page that came over HTTPS asks the browser to stay on it, and talks to nobody unexpected", async () => {
  const visitor = new Visitor();
  const plain = await visitor.fetch("/", { headers: { accept: "text/html" } });
  expect(plain.headers.get("strict-transport-security")).toBeNull();
  const secure = await visitor.fetch("/", {
    headers: { accept: "text/html", "X-Forwarded-Proto": "https" },
  });
  expect(secure.headers.get("strict-transport-security")).toBe(
    "max-age=31536000",
  );
  expect(secure.headers.get("content-security-policy")).toContain(
    "connect-src 'self' https://tiles.openfreemap.org https://us.i.posthog.com;",
  );
  expect(secure.headers.get("content-security-policy")).toContain(
    "script-src 'self' 'unsafe-inline' https://www.youtube.com https://challenges.cloudflare.com https://static.cloudflareinsights.com/beacon.min.js/;",
  );
  expect(secure.headers.get("content-security-policy")).toContain(
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://challenges.cloudflare.com;",
  );
});

test("every page is drawn by the server, in the language and theme that were chosen", async () => {
  const visitor = new Visitor();
  const prefs = encodeURIComponent('{"locale":"pt-BR","theme":"dark"}');
  const headers = {
    accept: "text/html",
    "accept-language": "en-US",
    cookie: `mapagaio-prefs=${prefs}`,
  };
  const home = await (await visitor.fetch("/", { headers })).text();
  expect(home).toContain('<html lang="pt-BR" data-theme="dark"');
  expect(home).not.toContain("noindex");
  const room = await visitor.fetch("/r/ABCDE", { headers });
  expect(room.status).toBe(200);
  const page = await room.text();
  expect(page).toContain("Carregando…");
  expect(page).toContain('<meta name="robots" content="noindex"');
  const nowhere = await visitor.fetch("/unknown", { headers });
  expect(nowhere.status).toBe(404);
  expect(await nowhere.text()).toContain("Esta página não está no mapa");
});

test("terms and privacy pages render on the server in the visitor's language", async () => {
  const visitor = new Visitor();
  const englishTerms = await visitor.fetch("/terms", {
    headers: { accept: "text/html", "accept-language": "en-US" },
  });
  expect(englishTerms.status).toBe(200);
  const termsHtml = await englishTerms.text();
  expect(termsHtml).toContain("Terms of use");
  expect(termsHtml).toContain("<title>Terms of use · Mapagaio</title>");
  expect(termsHtml).not.toContain("noindex");

  const portuguesePrivacy = await visitor.fetch("/privacy", {
    headers: {
      accept: "text/html",
      "accept-language": "en-US",
      cookie: `mapagaio-prefs=${encodeURIComponent('{"locale":"pt-BR","theme":"dark"}')}`,
    },
  });
  expect(portuguesePrivacy.status).toBe(200);
  const privacyHtml = await portuguesePrivacy.text();
  expect(privacyHtml).toContain('<html lang="pt-BR" data-theme="dark"');
  expect(privacyHtml).toContain("Privacidade");
  expect(privacyHtml).toContain("LGPD");
  expect(privacyHtml).toContain("<title>Privacidade · Mapagaio</title>");
  expect(privacyHtml).not.toContain("noindex");
});

test("a page carries the analytics token only when the server has one", async () => {
  const headers = { accept: "text/html" };
  const without = await new Visitor().fetch("/", { headers });
  expect(await without.text()).not.toContain("posthog-token");
  startBackend({ postHogToken: "phc_test" });
  const page = await new Visitor().fetch("/", { headers });
  expect(await page.text()).toContain(
    '<meta content="phc_test" name="posthog-token"/>',
  );
});
