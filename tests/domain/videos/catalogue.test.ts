import { distanceKm } from "~/modules/rooms/domain/coordinates";
import { MinCountryVideos } from "~/modules/rooms/domain/match-options";
import { Continent } from "~/modules/videos/domain/continent";
import { Video } from "~/modules/videos/domain/video";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";

const videos = new VideoRepository().listVideos();

/** Generous boxes, to catch a point typed with the wrong sign or geocoded elsewhere. */
const boxes: Record<
  Continent,
  [west: number, south: number, east: number, north: number]
> = {
  [Continent.SouthAmerica]: [-92, -56, -32, 14],
  [Continent.NorthAmerica]: [-172, 7, -50, 72],
  [Continent.Europe]: [-25, 34, 60, 72],
  [Continent.Asia]: [26, -11, 146, 56],
  [Continent.Africa]: [-26, -35, 58, 38],
  [Continent.Oceania]: [112, -48, 180, 22],
};

describe("the catalogue", () => {
  test("has no repeated video", () => {
    expect(new Set(videos.map(({ id }) => id)).size).toBe(videos.length);
    expect(new Set(videos.map(({ youtubeId }) => youtubeId)).size).toBe(
      videos.length,
    );
  });

  test("covers every continent, with South America and Brazil ahead", () => {
    function count(continent: Continent) {
      return videos.filter((video) => video.continent === continent).length;
    }
    for (const continent of Object.values(Continent)) {
      expect(count(continent)).toBeGreaterThanOrEqual(20);
    }
    expect(count(Continent.SouthAmerica)).toBeGreaterThanOrEqual(80);
    const brazil = videos.filter(({ country }) => country === "BR");
    expect(brazil.length).toBeGreaterThanOrEqual(40);
    expect(brazil.length).toBeGreaterThan(MinCountryVideos);
  });

  test("puts every point inside its continent", () => {
    const strays = videos.filter(({ continent, lat, lng }) => {
      const [west, south, east, north] = boxes[continent];
      const isPacific = continent === Continent.Oceania && lng < -130;
      const isInside = lng >= west && lng <= east && lat >= south;
      return !(isPacific || (isInside && lat <= north));
    });
    expect(strays.map(({ id }) => id)).toEqual([]);
  });

  test("keeps videos of one city close to each other", () => {
    const far = videos.flatMap((one) =>
      videos.filter(
        (other) =>
          one.country === other.country &&
          one.city.en === other.city.en &&
          distanceKm(one, other) > 60,
      ),
    );
    expect(far.map(({ id }) => id)).toEqual([]);
  });

  test("starts rounds inside the footage, with time to play", () => {
    for (const { id, startSeconds, endSeconds } of videos) {
      const [first, last] = startSeconds;
      expect(first, id).toBeGreaterThan(0);
      expect(last, id).toBeGreaterThanOrEqual(first);
      expect(endSeconds - last, id).toBeGreaterThanOrEqual(30);
    }
  });

  test("refuses to keep what a channel wrote under its video", () => {
    const [video] = videos;
    const description = "Subscribe for more walks";
    const evidence = { ...video?.evidence, description };
    expect(Video.safeParse({ ...video, evidence }).success).toBe(false);
  });

  test("says what supports each place", () => {
    for (const { id, evidence } of videos) {
      expect(evidence.title, id).not.toBe("");
      expect(evidence.place, id).not.toBe("");
      expect(evidence.osm, id).toMatch(/^[NWR]\d+$/);
    }
  });
});
