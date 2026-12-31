import { dropTiles, expect, guess, openHome, test } from "~/tests/support/e2e";

test("a solo match goes from the first screen to the points", async ({
  page,
}) => {
  await dropTiles(page);
  await openHome(page);
  await page.getByRole("button", { name: "Play solo" }).click();
  await page.getByLabel("Rounds").click();
  await page.getByRole("option", { name: "2", exact: true }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await guess(page);
  await expect(page.getByText("The real place")).toBeVisible();
  await page.getByRole("button", { name: "Next round" }).click();
  await guess(page);
  await page.getByRole("button", { name: "See the results" }).click();
  await expect(page.getByText("Your match")).toBeVisible();
});
