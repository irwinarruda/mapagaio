export const Continent = {
  SouthAmerica: "south-america",
  NorthAmerica: "north-america",
  Europe: "europe",
  Asia: "asia",
  Africa: "africa",
  Oceania: "oceania",
} as const;
export type Continent = ValueOf<typeof Continent>;
