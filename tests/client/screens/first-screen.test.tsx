import { act, screen, within } from "@testing-library/react";
import { mockDb } from "~/client/mock/db";
import { container } from "~/client/shared/container";
import { useApp } from "~/client/shared/stores/app";
import {
  type TurnstileResult,
  TurnstileStatus,
} from "~/modules/rooms/client/app/gateways/ITurnstileGateway";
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

test("the button that was pressed spins and waits, and so does the top of the page", async () => {
  const { user } = await openApp("/");
  const progress = () =>
    screen.queryByRole("progressbar", { name: "Loading…" });
  expect(progress()).toBeNull();
  const answer = Promise.withResolvers<TurnstileResult>();
  const turnstile = container.get("ITurnstileGateway");
  vi.spyOn(turnstile, "getToken").mockReturnValueOnce(answer.promise);
  await user.click(press("Play solo"));
  expect(press("Play solo")).toBeDisabled();
  expect(press("Play solo")).toHaveAttribute("aria-busy", "true");
  expect(press("Create a room")).toBeDisabled();
  expect(press("Create a room")).toHaveAttribute("aria-busy", "false");
  expect(progress()).toBeVisible();
  await act(async () => answer.resolve({ status: TurnstileStatus.Ready }));
  expect(await see("Solo match")).toBeVisible();
  expect(progress()).toBeNull();
});

test("a kept place is given up with one tap, and its solo room is gone", async () => {
  const { user, router } = await openApp("/");
  await user.click(press("Play solo"));
  await see("Solo match");
  const code = useApp.getState().room?.code ?? "";
  await router.navigate({ to: "/" });
  await see("Your place is still there");
  expect(mockDb.rooms.has(code)).toBe(true);
  await user.click(press("Give up your place"));
  expect(screen.queryByText("Your place is still there")).toBeNull();
  expect(mockDb.rooms.has(code)).toBe(false);
  expect(useApp.getState().lastRoomCode).toBeUndefined();
});

test("a new theme opens as a circle from the button that chose it", async () => {
  const { user } = await openApp("/");
  const { dataset, style } = document.documentElement;
  const start = vi.fn((change: () => void) => {
    change();
    return { ready: Promise.reject(new Error("skipped")) };
  });
  Object.assign(document, { startViewTransition: start });
  await user.click(press("Language and appearance"));
  const dark = await screen.findByRole("button", { name: "Dark" });
  vi.spyOn(dark, "getBoundingClientRect").mockReturnValue(
    new DOMRect(window.innerWidth - 60, 20, 40, 20),
  );
  await user.click(dark);
  expect(dataset.theme).toBe("dark");
  expect(style.getPropertyValue("--reveal-at")).toBe(
    `${window.innerWidth - 40}px 30px`,
  );
  const reach = Math.hypot(window.innerWidth - 40, window.innerHeight - 30);
  expect(style.getPropertyValue("--reveal-reach")).toBe(`${reach}px`);
  await user.click(dark);
  expect(start).toHaveBeenCalledOnce();

  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  await user.click(press("Light"));
  expect(dataset.theme).toBe("light");
  expect(start).toHaveBeenCalledOnce();
  Reflect.deleteProperty(document, "startViewTransition");
});

test("a browser that cannot animate the theme just changes it", async () => {
  const { user } = await openApp("/");
  await user.click(press("Language and appearance"));
  await user.click(await screen.findByRole("button", { name: "Dark" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
});

function holdTurnstile() {
  const answer = Promise.withResolvers<TurnstileResult>();
  const turnstile = container.get("ITurnstileGateway");
  vi.spyOn(turnstile, "getToken").mockReturnValueOnce(answer.promise);
  return () =>
    act(async () => answer.resolve({ status: TurnstileStatus.Cancelled }));
}

function findBusyButtons() {
  return screen
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-busy") === "true");
}

test("the way back waits while another room opens or the place is given up", async () => {
  const { user, router } = await openApp("/");
  await user.click(press("Play solo"));
  await see("Solo match");
  await router.navigate({ to: "/" });
  await see("Your place is still there");
  const cancel = holdTurnstile();
  await user.click(press("Play solo"));
  expect(press("Go back")).toBeDisabled();
  await cancel();
  expect(press("Go back")).toBeEnabled();

  const answer = Promise.withResolvers<void>();
  const repository = container.get("IRoomRepository");
  vi.spyOn(repository, "giveUpSeat").mockReturnValueOnce(answer.promise);
  await user.click(press("Give up your place"));
  expect(press("Go back")).toBeDisabled();
  await user.click(press("Go back"));
  expect(router.state.location.pathname).toBe("/");
  await act(async () => answer.resolve());
  expect(screen.queryByText("Your place is still there")).toBeNull();
});

test("the way back opens the kept room", async () => {
  const { user, router } = await openApp("/");
  await user.click(press("Play solo"));
  await see("Solo match");
  const { pathname } = router.state.location;
  await router.navigate({ to: "/" });
  await see("Your place is still there");
  await user.click(press("Go back"));
  expect(await see("Solo match")).toBeVisible();
  expect(router.state.location.pathname).toBe(pathname);
});

test("a listed room's code typed by hand spins only the button of the code", async () => {
  const { user } = await openApp("/");
  await see("Open rooms, anyone can enter");
  const [listed] = screen.getAllByRole("button", { name: /^Enter: / });
  if (!listed) throw new Error("No room is listed.");
  const [room] = useApp.getState().publicRooms;
  await user.type(screen.getByLabelText("Your name"), "Marina");
  await user.type(screen.getByLabelText("Got a room code?"), room?.code ?? "");
  const cancelCode = holdTurnstile();
  await user.click(press("Enter"));
  expect(findBusyButtons()).toEqual([press("Enter")]);
  await cancelCode();
  const cancelListed = holdTurnstile();
  await user.click(listed);
  expect(findBusyButtons()).toEqual([listed]);
  await cancelListed();
  expect(findBusyButtons()).toEqual([]);
});
