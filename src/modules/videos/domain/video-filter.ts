import type { Continent } from "./continent";
import type { Video } from "./video";
import type { Light, Movement } from "./video-kind";

export interface VideoFilter {
  continent?: Continent;
  country?: string;
  movements: readonly Movement[];
  lights: readonly Light[];
}

type Facets = Pick<Video, "continent" | "country" | "movement" | "light">;

export function matchesFilter(video: Facets, filter: VideoFilter) {
  return (
    (!filter.continent || video.continent === filter.continent) &&
    (!filter.country || video.country === filter.country) &&
    filter.movements.includes(video.movement) &&
    filter.lights.includes(video.light)
  );
}
