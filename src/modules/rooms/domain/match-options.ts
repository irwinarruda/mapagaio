import { z } from "zod/mini";
import { Continent } from "~/modules/videos/domain/continent";
import type { VideoFilter } from "~/modules/videos/domain/video-filter";
import { Light, Movement } from "~/modules/videos/domain/video-kind";

export const roundCounts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20] as const;

export const roundSeconds = [
  15, 30, 45, 60, 90, 120, 180, 240, 300, 0,
] as const;

export const VideoControl = {
  Skip: "skip",
  Speed: "speed",
} as const;
export type VideoControl = ValueOf<typeof VideoControl>;

export const minCountryVideos = 5;

export const Scope = {
  World: "world",
  Continent: "continent",
  Country: "country",
} as const;
export type Scope = ValueOf<typeof Scope>;

const Location = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal(Scope.World) }),
  z.object({
    scope: z.literal(Scope.Continent),
    continent: z.enum(Continent),
  }),
  z.object({
    scope: z.literal(Scope.Country),
    country: z.string().check(z.regex(/^[A-Z]{2}$/)),
  }),
]);
export type Location = z.infer<typeof Location>;

export const MatchOptions = z.object({
  rounds: z.literal(roundCounts),
  seconds: z.literal(roundSeconds),
  location: Location,
  movements: z.array(z.enum(Movement)).check(z.minLength(1)),
  lights: z.array(z.enum(Light)).check(z.minLength(1)),
  controls: z.array(z.enum(VideoControl)),
  hasSpeedBonus: z.boolean(),
});
export type MatchOptions = z.infer<typeof MatchOptions>;

export const defaultMatchOptions: MatchOptions = {
  rounds: 5,
  seconds: 60,
  location: { scope: Scope.World },
  movements: Object.values(Movement),
  lights: Object.values(Light),
  controls: Object.values(VideoControl),
  hasSpeedBonus: false,
};

export function toVideoFilter({
  location,
  movements,
  lights,
}: MatchOptions): VideoFilter {
  return {
    continent:
      location.scope === Scope.Continent ? location.continent : undefined,
    country: location.scope === Scope.Country ? location.country : undefined,
    movements,
    lights,
  };
}

export function toAreaFilter(options: MatchOptions): VideoFilter {
  return {
    ...toVideoFilter(options),
    movements: Object.values(Movement),
    lights: Object.values(Light),
  };
}
