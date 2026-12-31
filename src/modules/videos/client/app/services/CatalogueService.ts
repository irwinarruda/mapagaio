import { container } from "~/client/shared/container";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import type { CatalogueGroupDTO } from "~/modules/videos/contracts/http/catalogue";

export type CatalogueService = {
  catalogue: CatalogueGroupDTO[];
  loadCatalogue(): Promise<void>;
};

type CatalogueRequest = {
  loading?: Promise<void>;
  retry?: ReturnType<typeof setTimeout>;
};

const RetryMs = 3_000;

export const createCatalogueService: ServiceCreator<CatalogueService> = (
  set,
  get,
) => {
  const request: CatalogueRequest = {};

  return {
    catalogue: [],
    async loadCatalogue() {
      const { catalogue } = get();
      if (catalogue.length > 0) return;
      request.loading ??= _load(set, get, request);
      await request.loading;
    },
  };
};

async function _load(
  set: SetOwn<CatalogueService>,
  get: () => AppServices,
  request: CatalogueRequest,
) {
  try {
    clearTimeout(request.retry);
    const catalogueRepository = container.get("ICatalogueRepository");
    const { groups } = await catalogueRepository.getCatalogue();
    set({ catalogue: groups });
  } catch {
    request.retry = setTimeout(() => {
      const { loadCatalogue } = get();
      void loadCatalogue();
    }, RetryMs);
  } finally {
    request.loading = undefined;
  }
}
