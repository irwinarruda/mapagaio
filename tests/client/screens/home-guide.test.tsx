import { screen } from "@testing-library/react";
import { openApp, press, see } from "~/tests/support/open-app";

test("the guide leads to the game in the other language, and the choice is kept", async () => {
  const { user, router } = await openApp("/en");
  expect(await see("Guess the city or the country")).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Jogar em português" }));
  expect(await see("Adivinhe a cidade ou o país")).toBeVisible();
  expect(router.state.location.pathname).toBe("/");
  expect(document.documentElement).toHaveAttribute("lang", "pt-BR");
  expect(document.cookie).toContain("pt-BR");
  await user.click(screen.getByRole("link", { name: "Play in English" }));
  expect(await see("Guess the city or the country")).toBeVisible();
  expect(router.state.location.pathname).toBe("/en");
});

test("the language menu changes the guide where it is", async () => {
  const { user } = await openApp("/en");
  await user.click(press("Language and appearance"));
  await user.click(await screen.findByRole("button", { name: "Português" }));
  expect(await see("Adivinhe a cidade ou o país")).toBeVisible();
  expect(document.title).toContain("adivinhe a cidade pelo vídeo");
});
