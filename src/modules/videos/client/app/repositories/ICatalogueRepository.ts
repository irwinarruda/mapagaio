import type { CatalogueResponseDTO } from "~/modules/videos/contracts/http/catalogue";

export interface ICatalogueRepository {
  getCatalogue(): Promise<CatalogueResponseDTO>;
}
