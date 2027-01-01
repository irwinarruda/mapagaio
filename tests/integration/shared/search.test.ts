import { existsSync, readFileSync } from "node:fs";
import en from "~/client/shared/i18n/home-guide.en.json";
import ptBR from "~/client/shared/i18n/home-guide.pt-BR.json";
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
  return response.text();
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

function readAlternates(source: string, name = "link") {
  return readTags(source, name)
    .filter(({ rel }) => rel === "alternate")
    .map(({ hreflang, href }) => [hreflang, href]);
}

test("a crawler finds each language at its own address, whole, and a way to the other", async () => {
  for (const { path, other, lang, guide } of [
    { path: "/", other: "/en", lang: "pt-BR", guide: ptBR },
    { path: "/en", other: "/", lang: "en", guide: en },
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
    const words = page.replaceAll("&#x27;", "'");
    for (const { title, body } of [...guide.steps, ...guide.questions]) {
      expect(words).toContain(title);
      expect(words).toContain(body);
    }
  }
});

test("the first page in English says that its address is the English one", async () => {
  const page = await crawl("/", { "accept-language": "en-US" });
  expect(page).toContain('<html lang="en"');
  expect(readCanonical(page)).toBe(`${Site}/en`);
});

test("a saved language wins over the address", async () => {
  const prefs = encodeURIComponent('{"locale":"pt-BR","theme":"dark"}');
  const page = await crawl("/en", { cookie: `mapagaio-prefs=${prefs}` });
  expect(page).toContain('<html lang="pt-BR"');
  expect(readCanonical(page)).toBe(`${Site}/`);
});

test("the first page tells machines what the game is", async () => {
  const page = await crawl("/en");
  const [, data = ""] =
    page.match(/<script type="application\/ld\+json">(.*?)<\/script>/) ?? [];
  expect(JSON.parse(data)["@graph"]).toMatchObject([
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
  expect(readCanonical(await crawl("/terms"))).toBe(`${Site}/terms`);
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
