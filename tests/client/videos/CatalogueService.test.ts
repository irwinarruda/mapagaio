import { container } from "~/client/shared/container";
import { createCatalogueService } from "~/modules/videos/client/app/services/CatalogueService";
import type { CatalogueGroupDTO } from "~/modules/videos/contracts/http/catalogue";
import { createServiceStore } from "~/tests/support/create-service-store";

const groups = [{ country: "BR", count: 3 }] as CatalogueGroupDTO[];

test("the catalogue is asked for once, and again when it did not come", async () => {
  vi.useFakeTimers();
  const getCatalogue = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValue({ groups });
  container.register("ICatalogueRepository", { getCatalogue });
  const store = createServiceStore(createCatalogueService);
  const { loadCatalogue } = store.getState();
  await Promise.all([loadCatalogue(), loadCatalogue()]);
  expect(getCatalogue).toHaveBeenCalledOnce();
  expect(store.getState().catalogue).toEqual([]);
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.getState().catalogue).toEqual(groups);
  await loadCatalogue();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(getCatalogue).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});
