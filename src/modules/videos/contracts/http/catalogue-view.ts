import type { Video } from "~/modules/videos/domain/video";
import type { CatalogueGroupDTO } from "./catalogue";

export function groupVideos(videos: readonly Video[]): CatalogueGroupDTO[] {
  const groups = new Map<string, CatalogueGroupDTO>();
  for (const { continent, country, movement, light } of videos) {
    const key = [country, movement, light].join();
    const count = (groups.get(key)?.count ?? 0) + 1;
    groups.set(key, { continent, country, movement, light, count });
  }
  return [...groups.values()];
}
