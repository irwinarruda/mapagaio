import { defineEndpoint } from "~/shared/contracts/http/endpoint";
import { CatalogueResponseDTO } from "./catalogue";

export const catalogueEndpoints = {
  get: defineEndpoint({
    method: "GET",
    path: "/api/v1/catalogue",
    result: CatalogueResponseDTO,
  }),
};
