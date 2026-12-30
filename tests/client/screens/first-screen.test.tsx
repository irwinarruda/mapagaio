import { screen, within } from "@testing-library/react";
import { useApp } from "~/client/shared/stores/app";
import { openApp, press, see } from "~/tests/support/open-app";

type User = Awaited<ReturnType<typeof openApp>>["user"];

async function enterCode(user: User, code: string, name?: string) {
  if (name) await user.type(screen.getByLabelText("Your name"), name);
  await user.type(screen.getByLabelText("Got a room code?"), code);
  await user.click(press("Enter"));
}

test("a name and a code lead straight into the room", async () => {
  const { user } = await openApp("/");
  await enterCode(user, "joins", "Marina");
  expect(await see("Marina (you)")).toBeVisible();
  expect(screen.queryByText("You're invited")).toBeNull();
});

test("a name typed on the first screen is still there on the invitation", async () => {
  const { user, router } = await openApp("/");
  await enterCode(user, "JOINS");
  expect(await see("You're invited")).toBeVisible();
  await user.click(screen.getByRole("link", { name: "Back to Mapagaio" }));
  await user.type(await screen.findByLabelText("Your name"), "Marina");
  await router.navigate({ to: "/r/$code", params: { code: "JOINS" } });
  await see("You're invited");
  expect(screen.getByLabelText("Your name")).toHaveValue("Marina");
});

test("a code that opens no room says so where it was typed", async () => {
  const { user, router } = await openApp("/");
  await enterCode(user, "ZZZZZ", "Marina");
  expect(await see("This room doesn't exist.")).toBeVisible();
  expect(router.state.location.pathname).toBe("/");
});

test("a missing name is asked for in the same way on both first screens", async () => {
  const { user, router } = await openApp("/");
  await user.click(press("Create a room"));
  expect(screen.getByRole("alert")).toHaveTextContent("Choose a name first.");
  expect(screen.getByLabelText("Your name")).toHaveFocus();
  await user.type(screen.getByLabelText("Your name"), "M");
  expect(screen.queryByRole("alert")).toBeNull();
  await user.clear(screen.getByLabelText("Your name"));

  await router.navigate({ to: "/r/$code", params: { code: "JOINS" } });
  await user.click(
    await screen.findByRole("button", { name: "Join the room" }),
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Choose a name first.");
  expect(screen.getByLabelText("Your name")).toHaveFocus();
});

test("the keyboard walks the first screen in reading order", async () => {
  const { user } = await openApp("/");
  await user.click(screen.getByLabelText("Your name"));
  await user.tab();
  expect(press("Create a room")).toHaveFocus();
  await user.tab();
  expect(press("Play solo")).toHaveFocus();
});

test("a public room is entered in one tap", async () => {
  const { user } = await openApp("/");
  await user.type(screen.getByLabelText("Your name"), "Marina");
  expect(await see("Open rooms, anyone can enter")).toBeVisible();
  const [enter] = screen.getAllByRole("button", { name: /^Enter: Tom's room/ });
  if (enter) await user.click(enter);
  expect(await see("Marina (you)")).toBeVisible();
});

test("a solo match without a name starts at once and keeps no name", async () => {
  const { user } = await openApp("/");
  await user.click(press("Play solo"));
  expect(await see("Solo match")).toBeVisible();
  await user.click(
    within(screen.getByRole("banner")).getByText("Home", { exact: false }),
  );
  const kept = (await see("Your place is still there"))?.parentElement;
  expect(kept).toHaveTextContent(/Room \w{5}/);
  expect(kept).not.toHaveTextContent("with");
  expect(screen.getByLabelText("Your name")).toHaveValue("");
  expect(useApp.getState().profile).toBeUndefined();
});

test("a first visit offers no place to go back to", async () => {
  await openApp("/");
  expect(screen.queryByText("Your place is still there")).toBeNull();
});

test("the player picks a picture, and it goes into the room", async () => {
  const { user } = await openApp("/");
  await user.click(press(/emoji|picture/i));
  await user.click(await screen.findByRole("button", { name: "🐙" }));
  await enterCode(user, "JOINS", "Marina");
  await see("Marina (you)");
  expect(useApp.getState().profile).toEqual({ name: "Marina", emoji: "🐙" });
});

test("a screen that breaks says so and offers a way on", async () => {
  const complain = vi.spyOn(console, "error").mockImplementation(() => {});
  useApp.setState({
    loadPlayer() {
      throw new Error("broken");
    },
  });
  await openApp("/");
  expect(await see("Something broke here")).toBeVisible();
  expect(press("Reload the page")).toBeEnabled();
  expect(complain).toHaveBeenCalled();
  complain.mockRestore();
});
