import { z } from "zod/mini";
import { Continent } from "~/modules/videos/domain/continent";
import { Light, Movement } from "~/modules/videos/domain/video-kind";

export const CatalogueGroupDTO = z.object({
  continent: z.enum(Continent),
  country: z.string(),
  movement: z.enum(Movement),
  light: z.enum(Light),
  count: z.int().check(z.positive()),
});
export type CatalogueGroupDTO = z.infer<typeof CatalogueGroupDTO>;

export const CatalogueResponseDTO = z.object({
  groups: z.array(CatalogueGroupDTO),
});
export type CatalogueResponseDTO = z.infer<typeof CatalogueResponseDTO>;
