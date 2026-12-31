import type { CatalogueResponseDTO } from "~/modules/videos/contracts/http/catalogue";

export type ICatalogueRepository = {
  getCatalogue(): Promise<CatalogueResponseDTO>;
};
