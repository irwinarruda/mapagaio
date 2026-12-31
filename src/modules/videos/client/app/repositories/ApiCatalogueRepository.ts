import type { ApiClient } from "~/client/shared/app/gateways/ApiClient";
import { CatalogueEndpoints } from "~/modules/videos/contracts/http/catalogue-endpoints";
import type { ICatalogueRepository } from "./ICatalogueRepository";

export class ApiCatalogueRepository implements ICatalogueRepository {
  constructor(private readonly client: ApiClient) {}

  getCatalogue() {
    return this.client.call(CatalogueEndpoints.get, {});
  }
}
