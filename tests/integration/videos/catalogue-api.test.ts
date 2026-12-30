import { CatalogueResponseDTO } from "~/modules/videos/contracts/http/catalogue";
import { send, withBackend } from "~/tests/support/backend";
import { AppBrowser } from "~/tests/support/browser";

withBackend();

test("the lobby can count the videos of a filter, and learns no video", async () => {
  const response = await send("GET", "/api/v1/catalogue");
  const text = await response.text();
  const { groups } = CatalogueResponseDTO.parse(JSON.parse(text));
  expect(groups.length).toBeGreaterThan(20);
  expect(text).not.toMatch(/youtube|city|"lat"/i);

  const app = new AppBrowser().openApp();
  await app.getState().loadCatalogue();
  expect(app.getState().catalogue).toEqual(groups);
});
