import { type MatchOptions, Scope } from "~/modules/rooms/domain/match-options";
import type { CatalogueGroupDTO } from "~/modules/videos/contracts/http/catalogue";
import { Continent } from "~/modules/videos/domain/continent";

type Bounds = [west: number, south: number, east: number, north: number];

const worldView: Bounds = [-150, -52, 165, 72];
const tallWorldView: Bounds = [-112, -52, 48, 60];

const continentViews: Record<Continent, Bounds> = {
  [Continent.SouthAmerica]: [-84, -56, -32, 14],
  [Continent.NorthAmerica]: [-130, 6, -55, 56],
  [Continent.Europe]: [-24, 34, 42, 68],
  [Continent.Asia]: [30, -12, 146, 54],
  [Continent.Africa]: [-20, -36, 54, 38],
  [Continent.Oceania]: [108, -48, 182, 2],
};

export function chooseMapView(
  { location }: MatchOptions,
  catalogue: readonly CatalogueGroupDTO[],
  isTall: boolean,
): Bounds {
  const world = isTall ? tallWorldView : worldView;
  if (location.scope === Scope.Continent) {
    return continentViews[location.continent];
  }
  if (location.scope === Scope.Country) {
    const group = catalogue.find(({ country }) => country === location.country);
    return group ? continentViews[group.continent] : world;
  }
  return world;
}
