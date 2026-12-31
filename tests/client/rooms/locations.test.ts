import { countVideos } from "~/modules/rooms/client/app/utils/locations";
import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import { Continent } from "~/modules/videos/domain/continent";
import { Light, Movement } from "~/modules/videos/domain/video-kind";

const catalogue = [
  {
    continent: Continent.SouthAmerica,
    country: "BR",
    movement: Movement.Walking,
    light: Light.Day,
    count: 40,
  },
  {
    continent: Continent.Europe,
    country: "PT",
    movement: Movement.Drone,
    light: Light.Night,
    count: 3,
  },
];

test("counts the videos the filters leave", () => {
  expect(countVideos(catalogue, DefaultMatchOptions)).toBe(43);
  expect(
    countVideos(catalogue, {
      ...DefaultMatchOptions,
      location: { scope: "country", country: "BR" },
    }),
  ).toBe(40);
});
