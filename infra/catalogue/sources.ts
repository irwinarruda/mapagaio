import { z } from "zod";

const RequestHeaders = { "User-Agent": "mapagaio-catalogue/1.0" };
/** Nominatim asks for one question a second at most. */
const PauseMs = 1_100;

const Listed = z.object({ title: z.string(), author_name: z.string() });

const Place = z.object({
  lat: z.coerce.number(),
  lon: z.coerce.number(),
  name: z.string(),
  display_name: z.string(),
  address: z.record(z.string(), z.string()),
  namedetails: z.record(z.string(), z.string()).nullish(),
});
export type Place = z.output<typeof Place>;

export type VideoFacts = {
  title: string;
  channel: string;
  /** Nothing when YouTube does not say, as when it takes the script for a bot. */
  isPlayable?: boolean;
  lengthSeconds?: number;
};

export type PlaceFacts = {
  en: Place;
  "pt-BR": Place;
};

/** Nothing when the video is gone or private, or other sites may not play it. */
export async function findListing(id: string) {
  const oembed = new URL("https://www.youtube.com/oembed");
  oembed.searchParams.set("url", `https://www.youtube.com/watch?v=${id}`);
  oembed.searchParams.set("format", "json");
  const listed = await fetch(oembed, { headers: RequestHeaders });
  if (listed.status >= 500 || listed.status === 429) {
    throw new Error(`YouTube answers ${listed.status}. Try again later.`);
  }
  return listed.ok ? Listed.parse(await listed.json()) : undefined;
}

export async function lookUpVideo(id: string): Promise<VideoFacts | undefined> {
  const listing = await findListing(id);
  if (!listing) return undefined;
  const watch = await fetch(`https://www.youtube.com/watch?v=${id}`, {
    headers: RequestHeaders,
  });
  const page = await watch.text();
  const [, length] = /"lengthSeconds":"(\d+)"/.exec(page) ?? [];
  return {
    title: listing.title,
    channel: listing.author_name,
    isPlayable: findPlayable(page),
    lengthSeconds: length ? Number(length) : undefined,
  };
}

function findPlayable(page: string) {
  const [, status = ""] =
    /"playabilityStatus":\{"status":"([A-Z_]+)"/.exec(page) ?? [];
  const [, embed] = /"playableInEmbed":(true|false)/.exec(page) ?? [];
  if (embed === "false" || ["ERROR", "UNPLAYABLE"].includes(status)) {
    return false;
  }
  return status === "OK" && embed === "true" ? true : undefined;
}

/** Nothing when OpenStreetMap has no such object, or it has no place. */
export async function lookUpPlace(
  osm: string,
): Promise<PlaceFacts | undefined> {
  const en = await askNominatim(osm, "en");
  if (!en) return undefined;
  await new Promise((resolve) => setTimeout(resolve, PauseMs));
  const portuguese = await askNominatim(osm, "pt-BR");
  return portuguese && { en, "pt-BR": portuguese };
}

async function askNominatim(osm: string, language: string) {
  const url = new URL("https://nominatim.openstreetmap.org/lookup");
  url.search = new URLSearchParams({
    osm_ids: osm,
    format: "jsonv2",
    addressdetails: "1",
    namedetails: "1",
    "accept-language": language,
  }).toString();
  const response = await fetch(url, { headers: RequestHeaders });
  if (!response.ok) throw new Error(`Nominatim answers ${response.status}.`);
  const [place] = z.array(Place).parse(await response.json());
  return place;
}
