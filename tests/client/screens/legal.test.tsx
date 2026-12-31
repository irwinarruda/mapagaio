import { screen, within } from "@testing-library/react";
import { openApp, openRoom, press, see } from "~/tests/support/open-app";

test("terms and privacy open from the home footer and link to each other", async () => {
  const { user, router } = await openApp("/");
  await user.click(screen.getByRole("link", { name: "Terms" }));
  expect(
    await screen.findByRole("heading", { name: "Terms of use" }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe("/terms");
  expect(document.title).toBe("Terms of use · Mapagaio");
  expect(
    screen.getByRole("link", { name: "github.com/irwinarruda/mapagaio" }),
  ).toHaveAttribute("href", "https://github.com/irwinarruda/mapagaio");
  expect(
    screen.getByRole("link", {
      name: "github.com/irwinarruda/mapagaio/issues",
    }),
  ).toHaveAttribute("href", "https://github.com/irwinarruda/mapagaio/issues");

  await user.click(screen.getByRole("link", { name: "Privacy" }));
  expect(await screen.findByRole("heading", { name: "Privacy" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/privacy");
  expect(document.title).toBe("Privacy · Mapagaio");
  expect(await see("LGPD")).toBeVisible();
  expect(await see("We use PostHog, in the United States")).toBeVisible();

  await user.click(
    within(screen.getByRole("main")).getByRole("link", {
      name: "Back to Mapagaio",
    }),
  );
  expect(await see("Where in the world is this?")).toBeVisible();
});

test("an invited player can reach privacy from the invitation footer", async () => {
  const { user, router } = await openRoom("JOINS", "You're invited");
  await user.click(screen.getByRole("link", { name: "Privacy" }));
  expect(await screen.findByRole("heading", { name: "Privacy" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/privacy");
});

test("switching language translates the legal page and its title", async () => {
  const { user } = await openApp("/terms");
  expect(
    await screen.findByRole("heading", { name: "Terms of use" }),
  ).toBeVisible();
  await user.click(press("Language and appearance"));
  await user.click(await screen.findByRole("button", { name: "Português" }));
  expect(
    await screen.findByRole("heading", { name: "Termos de uso" }),
  ).toBeVisible();
  expect(document.title).toBe("Termos de uso · Mapagaio");
});
