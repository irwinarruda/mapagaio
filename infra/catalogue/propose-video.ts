import { distanceKm } from "~/modules/rooms/domain/coordinates";
import { Video } from "~/modules/videos/domain/video";
import type { Answers } from "./questions";
import type { PlaceFacts, VideoFacts } from "./sources";

const minPartSeconds = 120;
const maxCityKm = 60;
const cityKinds = ["city", "town", "village", "municipality", "hamlet"];
const latinText = /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}]+$/u;

export interface Proposal {
  video?: Video;
  /** For whoever reviews. It can be the channel's own text, so no entry keeps it. */
  proof?: string;
  problems: string[];
  /** What the script could not make sure of, for whoever reviews. */
  doubts: string[];
}

export function proposeVideo(
  answers: Answers,
  facts: { video?: VideoFacts; place?: PlaceFacts },
  catalogue: readonly Video[],
): Proposal {
  const { video, place } = facts;
  const problems = [
    ...findVideoProblems(answers, video, catalogue),
    ...(place ? [] : ["OpenStreetMap link: there is no such place"]),
  ];
  const doubts = video ? findDoubts(video) : [];
  if (!video || !place) return { problems, doubts };

  const country = (place.en.address.country_code ?? "").toUpperCase();
  if (!country) {
    problems.push("OpenStreetMap link: it is in no country");
    return { problems, doubts };
  }
  const city = {
    en: answers.city,
    "pt-BR":
      answers.cityInPortuguese || translateCity(answers, place, catalogue),
  };
  const { from, to, reach, proof } = answers;
  const spot = nameSpot(place);
  const entry = Video.parse({
    id: nameEntry(country, city.en, catalogue),
    youtubeId: answers.video,
    continent: answers.continent,
    country,
    city,
    ...(spot && spot !== city.en && { spot }),
    lat: roundDegrees(place.en.lat),
    lng: roundDegrees(place.en.lon),
    radiusKm: reach,
    movement: answers.movement,
    light: answers.light,
    startSeconds: [from, from + Math.floor((to - from) / 2)],
    endSeconds: to,
    evidence: {
      title: video.title,
      channel: video.channel,
      place: place.en.display_name,
      osm: answers.place,
    },
  });
  problems.push(...findPlaceProblems(entry, catalogue));
  return problems.length > 0
    ? { problems, doubts }
    : { video: entry, proof, problems, doubts };
}

function findVideoProblems(
  { video: id, from, to }: Answers,
  facts: VideoFacts | undefined,
  catalogue: readonly Video[],
) {
  const problems: string[] = [];
  const known = catalogue.find(({ youtubeId }) => youtubeId === id);
  if (known) {
    problems.push(
      `YouTube link: it is in the catalogue already, as ${known.id}`,
    );
  }
  if (!facts) {
    problems.push(
      "YouTube link: YouTube has no such video, or its owner does not let other sites play it",
    );
  }
  if (facts?.isPlayable === false) {
    problems.push("YouTube link: its owner does not let other sites play it");
  }
  if (from === 0) problems.push("Starts at: leave the intro out");
  if (to - from < minPartSeconds) {
    problems.push(
      `Ends at: it has to be at least ${minPartSeconds / 60} minutes after the start`,
    );
  }
  if (facts?.lengthSeconds && to > facts.lengthSeconds) {
    problems.push("Ends at: the video ends before that");
  }
  return problems;
}

function findPlaceProblems(entry: Video, catalogue: readonly Video[]) {
  const problems: string[] = [];
  const neighbor = catalogue.find(({ country }) => country === entry.country);
  if (neighbor && neighbor.continent !== entry.continent) {
    problems.push(
      `Continent: the catalogue has ${entry.country} in ${neighbor.continent}`,
    );
  }
  const namesake = catalogue.find(
    (other) =>
      other.country === entry.country &&
      other.city.en === entry.city.en &&
      distanceKm(other, entry) > maxCityKm,
  );
  if (namesake) {
    problems.push(
      `OpenStreetMap link: it is far from ${namesake.id}, which is in a city of the same name`,
    );
  }
  return problems;
}

function findDoubts({ isPlayable, lengthSeconds }: VideoFacts) {
  const doubts: string[] = [];
  if (isPlayable === undefined) doubts.push("Whether it plays on other sites");
  if (!lengthSeconds) doubts.push("How long the video is");
  return doubts;
}

/**
 * OpenStreetMap often knows a district, or a name no player would type: Chuo for
 * Tokyo. So its Portuguese is taken only when its English is what was answered.
 */
function translateCity(
  { city }: Answers,
  place: PlaceFacts,
  catalogue: readonly Video[],
) {
  const known = catalogue.find((video) => video.city.en === city);
  if (known) return known.city["pt-BR"];
  const kind = cityKinds.find((name) => place.en.address[name] === city);
  const translated = kind && place["pt-BR"].address[kind];
  return translated && latinText.test(translated) ? translated : city;
}

/** The name people there use, when a player can read it. */
function nameSpot({ en }: PlaceFacts) {
  const local = en.namedetails?.name ?? "";
  return latinText.test(local) ? local : en.name;
}

function nameEntry(country: string, city: string, catalogue: readonly Video[]) {
  const slug = `${country}-${city}`
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const ids = new Set(catalogue.map(({ id }) => id));
  let number = 1;
  while (ids.has(`${slug}-${number}`)) number += 1;
  return `${slug}-${number}`;
}

function roundDegrees(degrees: number) {
  return Number(degrees.toFixed(5));
}
