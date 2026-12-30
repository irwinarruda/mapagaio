import { mockDb } from "~/client/mock/db";
import { groupVideos } from "~/modules/videos/contracts/http/catalogue-view";
import type { ICatalogueRepository } from "./ICatalogueRepository";

export class TestCatalogueRepository implements ICatalogueRepository {
  async getCatalogue() {
    return { groups: groupVideos(mockDb.videos) };
  }
}
