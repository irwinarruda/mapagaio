import { z } from "zod/mini";
import { Continent } from "./continent";
import { Light, Movement } from "./video-kind";

const Seconds = z.int().check(z.nonnegative());

export const Video = z.object({
  id: z.string(),
  youtubeId: z.string().check(z.regex(/^[\w-]{11}$/)),
  continent: z.enum(Continent),
  country: z.string().check(z.regex(/^[A-Z]{2}$/)),
  city: z.object({ en: z.string(), "pt-BR": z.string() }),
  spot: z.optional(z.string()),
  lat: z.number().check(z.minimum(-90), z.maximum(90)),
  lng: z.number().check(z.minimum(-180), z.maximum(180)),
  radiusKm: z.number().check(z.positive()),
  movement: z.enum(Movement),
  light: z.enum(Light),
  startSeconds: z.tuple([Seconds, Seconds]),
  endSeconds: Seconds,
  evidence: z.strictObject({
    title: z.string(),
    channel: z.string(),
    place: z.string(),
    osm: z.string(),
  }),
});
export type Video = z.infer<typeof Video>;
