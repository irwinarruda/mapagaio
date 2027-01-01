import {
  getRouteDictionary,
  getRouteLocale,
} from "~/client/shared/i18n/dictionary";
import { HomePaths, Locale } from "~/shared/domain/prefs";

const SiteUrl = "https://mapagaio.com";
const ShareImage = `${SiteUrl}/brand/share.jpg`;

export const ShareMeta = [
  { property: "og:site_name", content: "Mapagaio" },
  { property: "og:type", content: "website" },
  { property: "og:image", content: ShareImage },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { name: "twitter:card", content: "summary_large_image" },
];

const HomeLinks = [
  { hrefLang: "pt", path: HomePaths[Locale.Portuguese] },
  { hrefLang: "en", path: HomePaths[Locale.English] },
  { hrefLang: "x-default", path: HomePaths[Locale.Portuguese] },
].map(({ hrefLang, path }) => ({
  rel: "alternate",
  hrefLang,
  href: SiteUrl + path,
}));

export function describeAddress(path: string) {
  const url = SiteUrl + path;
  return {
    meta: [{ property: "og:url", content: url }],
    links: [{ rel: "canonical", href: url }],
  };
}

export function describeHome({ match }: { match: { context: unknown } }) {
  const { meta } = getRouteDictionary(match);
  const path = HomePaths[getRouteLocale(match)];
  const address = describeAddress(path);
  const site = {
    "@type": "WebSite",
    name: "Mapagaio",
    url: `${SiteUrl}/`,
  };
  const game = {
    "@type": ["VideoGame", "WebApplication"],
    name: "Mapagaio",
    url: SiteUrl + path,
    description: meta.description,
    image: ShareImage,
    inLanguage: Object.values(Locale),
    genre: "Geography",
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    playMode: ["SinglePlayer", "MultiPlayer"],
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    sameAs: "https://github.com/irwinarruda/mapagaio",
  };
  const data = { "@context": "https://schema.org", "@graph": [site, game] };
  return {
    meta: address.meta,
    links: [...address.links, ...HomeLinks],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(data) }],
  };
}
