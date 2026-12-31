import { Continent } from "~/modules/videos/domain/continent";
import { drawVideo } from "~/modules/videos/domain/draw-video";
import type { Video } from "~/modules/videos/domain/video";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";
import { createRandom, createVideo } from "~/tests/support/rooms";

function drawMatch(
  pool: readonly Video[],
  rounds: number,
  random = createRandom(),
  seenIds = new Set<string>(),
) {
  const drawn: Video[] = [];
  for (let round = 0; round < rounds; round += 1) {
    const video = drawVideo({ pool, drawn, seenIds, random });
    if (video) drawn.push(video);
  }
  return drawn;
}

describe("drawing videos", () => {
  const catalogue = new VideoRepository().listVideos();

  test("shows every continent once in a six-round world match", () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const drawn = drawMatch(catalogue, 6, createRandom(seed));
      const continents = new Set(drawn.map(({ continent }) => continent));
      expect(continents.size).toBe(6);
    }
  });

  test("gives each continent the same share, however many videos it has", () => {
    const counts = new Map<string, number>();
    const random = createRandom(7);
    for (let match = 0; match < 600; match += 1) {
      const [first] = drawMatch(catalogue, 1, random);
      const continent = first?.continent ?? "";
      counts.set(continent, (counts.get(continent) ?? 0) + 1);
    }
    for (const continent of Object.values(Continent)) {
      expect(counts.get(continent)).toBeGreaterThan(70);
      expect(counts.get(continent)).toBeLessThan(130);
    }
  });

  test("never repeats a video or a country while there are others", () => {
    const drawn = drawMatch(catalogue, 20);
    expect(new Set(drawn.map(({ id }) => id)).size).toBe(20);
    expect(new Set(drawn.map(({ country }) => country)).size).toBe(20);
  });

  test("takes turns between countries of one continent", () => {
    const pool = [
      ...["a", "b", "c", "d", "e"].map((id) => createVideo({ id })),
      createVideo({ id: "f", country: "PE" }),
    ];
    const countries = drawMatch(pool, 2).map(({ country }) => country);
    expect(countries.toSorted()).toEqual(["BR", "PE"]);
  });

  test("leaves what the room has seen for last", () => {
    const pool = ["a", "b", "c"].map((id) => createVideo({ id }));
    const drawn = drawMatch(pool, 3, createRandom(), new Set(["a", "b"]));
    expect(drawn[0]?.id).toBe("c");
    expect(drawn).toHaveLength(3);
  });

  test("runs out instead of repeating", () => {
    expect(drawMatch([createVideo({ id: "a" })], 3)).toHaveLength(1);
  });
});
