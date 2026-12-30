import type { Video } from "./video";

export type Random = () => number;

type Drawable = Pick<Video, "id" | "continent" | "country" | "city">;

interface DrawInput<V extends Drawable> {
  pool: readonly V[];
  drawn: readonly V[];
  seenIds: ReadonlySet<string>;
  random: Random;
}

export function drawVideo<V extends Drawable>({
  pool,
  drawn,
  seenIds,
  random,
}: DrawInput<V>): V | undefined {
  const drawnIds = new Set(drawn.map((video) => video.id));
  const left = pool.filter((video) => !drawnIds.has(video.id));
  const unseen = left.filter((video) => !seenIds.has(video.id));
  let candidates = unseen.length > 0 ? unseen : left;
  for (const read of [readContinent, readCountry, readCity]) {
    candidates = keepLeastShown(candidates, drawn, read, random);
  }
  return pickOne(candidates, random);
}

function keepLeastShown<V extends Drawable>(
  candidates: V[],
  drawn: readonly V[],
  read: (video: Drawable) => string,
  random: Random,
) {
  const groups = Map.groupBy(candidates, read);
  const shown = [...groups.keys()].map((group) => ({
    group,
    count: drawn.filter((video) => read(video) === group).length,
  }));
  const least = Math.min(...shown.map(({ count }) => count));
  const chosen = pickOne(
    shown.filter(({ count }) => count === least),
    random,
  );
  return chosen ? (groups.get(chosen.group) ?? []) : [];
}

function pickOne<T>(items: readonly T[], random: Random): T | undefined {
  return items[Math.floor(random() * items.length)];
}

function readContinent(video: Drawable) {
  return video.continent;
}

function readCountry(video: Drawable) {
  return video.country;
}

function readCity(video: Drawable) {
  return `${video.country} ${video.city.en}`;
}
