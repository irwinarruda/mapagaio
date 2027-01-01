import { existsSync, readFileSync } from "node:fs";
import en from "~/client/shared/i18n/en.json";
import enGuide from "~/client/shared/i18n/home-guide.en.json";
import ptBRGuide from "~/client/shared/i18n/home-guide.pt-BR.json";
import catalogue from "~/modules/videos/server/repositories/videos.json";
import { Visitor, withBackend } from "~/tests/support/backend";

withBackend();

const Site = "https://mapagaio.com";

/** As Google's crawler asks: no cookie and no language. */
async function crawl(path: string, headers: Record<string, string> = {}) {
  const response = await new Visitor().fetch(path, {
    headers: { accept: "text/html", ...headers },
  });
  expect(response.status, path).toBe(200);
  const page = await response.text();
  return page.replaceAll("&#x27;", "'");
}

function readTags(source: string, name: string) {
  const tags = source.match(new RegExp(`<${name} [^>]*>`, "g")) ?? [];
  return tags.map((tag) => {
    const pairs = [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)];
    return Object.fromEntries(
      pairs.map(([, key = "", value]) => [key.toLowerCase(), value]),
    );
  });
}

function readMeta(page: string, name: string) {
  const metas = readTags(page, "meta");
  return metas.find((meta) => name === (meta.property ?? meta.name))?.content;
}

function readCanonical(page: string) {
  return readTags(page, "link").find(({ rel }) => rel === "canonical")?.href;
}

function readGraph(page: string) {
  const [, data = ""] =
    page.match(/<script type="application\/ld\+json">(.*?)<\/script>/) ?? [];
  return JSON.parse(data)["@graph"];
}

function readAlternates(source: string, name = "link") {
  return readTags(source, name)
    .filter(({ rel }) => rel === "alternate")
    .map(({ hreflang, href }) => [hreflang, href]);
}

test("a crawler finds each language at its own address, whole, and a way to the other", async () => {
  for (const { path, other, lang, guide } of [
    { path: "/", other: "/en", lang: "pt-BR", guide: ptBRGuide },
    { path: "/en", other: "/", lang: "en", guide: enGuide },
  ]) {
    const page = await crawl(path);
    expect(page).toContain(`<html lang="${lang}"`);
    expect(readCanonical(page)).toBe(Site + path);
    expect(readMeta(page, "og:url")).toBe(Site + path);
    expect(readAlternates(page)).toEqual([
      ["pt", `${Site}/`],
      ["en", `${Site}/en`],
      ["x-default", `${Site}/`],
    ]);
    expect(readMeta(page, "robots")).toBeUndefined();
    expect(readTags(page, "a").map(({ href }) => href)).toContain(other);
    for (const { title, body } of [...guide.steps, ...guide.questions]) {
      expect(page).toContain(title);
      expect(page).toContain(body);
    }
  }
});

test("an address signs as itself, whatever language its visitor reads", async () => {
  const prefs = encodeURIComponent('{"locale":"pt-BR","theme":"dark"}');
  for (const { path, lang, headers } of [
    { path: "/", lang: "en", headers: { "accept-language": "en-US" } },
    { path: "/en", lang: "en", headers: { "accept-language": "pt-BR" } },
    {
      path: "/en",
      lang: "pt-BR",
      headers: { cookie: `mapagaio-prefs=${prefs}` },
    },
  ]) {
    const page = await crawl(path, headers);
    expect(page, path).toContain(`<html lang="${lang}"`);
    expect(readCanonical(page), path).toBe(Site + path);
    expect(readMeta(page, "og:url"), path).toBe(Site + path);
    expect(readGraph(page)[1].url, path).toBe(Site + path);
  }
});

test("the legal pages introduce themselves when they are shared", async () => {
  for (const { path, name, lead } of [
    { path: "/terms", name: en.terms.title, lead: en.terms.lead },
    { path: "/privacy", name: en.privacy.title, lead: en.privacy.lead },
  ]) {
    const page = await crawl(path, { "accept-language": "en-US" });
    expect(page).toContain(`<title>${name} · Mapagaio</title>`);
    expect(readMeta(page, "og:title")).toBe(`${name} · Mapagaio`);
    expect(readMeta(page, "og:description")).toBe(lead);
    expect(readMeta(page, "description")).toBe(lead);
    expect(readMeta(page, "og:url")).toBe(Site + path);
    expect(readCanonical(page)).toBe(Site + path);
  }
});

test("the first page tells machines what the game is", async () => {
  const page = await crawl("/en");
  expect(readGraph(page)).toMatchObject([
    { "@type": "WebSite", name: "Mapagaio", url: `${Site}/` },
    {
      "@type": ["VideoGame", "WebApplication"],
      url: `${Site}/en`,
      offers: { price: 0 },
    },
  ]);
});

test("every link that is shared has a picture, and a room stays out of search", async () => {
  for (const path of ["/", "/terms", "/r/ABCDE"]) {
    const page = await crawl(path);
    const image = readMeta(page, "og:image") ?? "";
    expect(image.startsWith(Site), path).toBe(true);
    expect(existsSync(`public${new URL(image).pathname}`), path).toBe(true);
    expect(readMeta(page, "twitter:card")).toBe("summary_large_image");
  }
  const room = await crawl("/r/ABCDE");
  expect(readMeta(room, "robots")).toBe("noindex");
  expect(readCanonical(room)).toBeUndefined();
});

test("the sitemap lists the first page in each language, and robots.txt leads to it", async () => {
  const robots = readFileSync("public/robots.txt", "utf8");
  expect(robots).toContain(`\nSitemap: ${Site}/sitemap.xml\n`);
  expect(robots.match(/^Disallow: .*$/gm)).toEqual(["Disallow: /api/"]);
  const sitemap = readFileSync("public/sitemap.xml", "utf8");
  const places = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)];
  expect(places.map(([, place]) => place)).toEqual([`${Site}/`, `${Site}/en`]);
  const alternates = readAlternates(await crawl("/"));
  expect(readAlternates(sitemap, "xhtml:link")).toEqual([
    ...alternates,
    ...alternates,
  ]);
});

test("what the guide says of the catalogue is true", () => {
  expect(catalogue.length).toBeGreaterThan(800);
  const countries = new Set(catalogue.map(({ country }) => country));
  expect(countries.size).toBeGreaterThan(200);
});
