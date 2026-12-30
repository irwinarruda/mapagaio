import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";
import type { CatalogueGroupDTO } from "~/modules/videos/contracts/http/catalogue";

export interface CatalogueService {
  catalogue: CatalogueGroupDTO[];
  loadCatalogue: () => Promise<void>;
}

const retryMs = 3_000;

export const createCatalogueService: ServiceCreator<CatalogueService> = (
  set,
  get,
) => {
  let loading: Promise<void> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  async function load() {
    clearTimeout(retry);
    try {
      const { groups } = await container
        .get("ICatalogueRepository")
        .getCatalogue();
      set({ catalogue: groups });
    } catch {
      retry = setTimeout(() => void get().loadCatalogue(), retryMs);
    } finally {
      loading = undefined;
    }
  }

  return {
    catalogue: [],
    async loadCatalogue() {
      if (get().catalogue.length > 0) return;
      loading ??= load();
      await loading;
    },
  };
};
