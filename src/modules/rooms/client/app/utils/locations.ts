import {
  type Location,
  type MatchOptions,
  MinCountryVideos,
  Scope,
  toVideoFilter,
} from "~/modules/rooms/domain/match-options";
import type { CatalogueGroupDTO } from "~/modules/videos/contracts/http/catalogue";
import { Continent } from "~/modules/videos/domain/continent";
import { matchesFilter } from "~/modules/videos/domain/video-filter";

export function countVideos(
  catalogue: readonly CatalogueGroupDTO[],
  options: MatchOptions,
) {
  const filter = toVideoFilter(options);
  return sumVideos(catalogue.filter((group) => matchesFilter(group, filter)));
}

export function hasTooFewVideos(
  catalogue: readonly CatalogueGroupDTO[],
  options: MatchOptions,
) {
  const isKnown = catalogue.length > 0;
  return isKnown && countVideos(catalogue, options) < options.rounds;
}

export function listContinents(catalogue: readonly CatalogueGroupDTO[]) {
  return Object.values(Continent).map((continent) => ({
    continent,
    location: { scope: Scope.Continent, continent } satisfies Location,
    count: sumVideos(
      catalogue.filter((group) => group.continent === continent),
    ),
  }));
}

export function listCountries(catalogue: readonly CatalogueGroupDTO[]) {
  return [...new Set(catalogue.map(({ country }) => country))]
    .map((country) => ({
      country,
      location: { scope: Scope.Country, country } satisfies Location,
      count: sumVideos(catalogue.filter((group) => group.country === country)),
    }))
    .filter(({ count }) => count >= MinCountryVideos);
}

export function sumVideos(groups: readonly CatalogueGroupDTO[]) {
  return groups.reduce((sum, { count }) => sum + count, 0);
}
