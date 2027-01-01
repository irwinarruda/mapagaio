import { act, screen } from "@testing-library/react";
import { container } from "~/client/shared/container";
import { useApp } from "~/client/shared/stores/app";
import { RoomTask } from "~/modules/rooms/client/app/entities/RoomTask";
import {
  type TurnstileResult,
  TurnstileStatus,
} from "~/modules/rooms/client/app/gateways/ITurnstileGateway";
import { openRoom, press, see } from "~/tests/support/open-app";

test("an invited player joins the friends already there", async () => {
  const { user } = await openRoom("JOINS", "You're invited");
  await user.type(screen.getByLabelText("Your name"), "Irene");
  await user.click(press("Join the room"));
  expect(await see("4 online")).toBeVisible();
  expect(screen.getByText("Waiting for Tom to start")).toBeVisible();
});

test("a room with a password asks for it, and only it opens the door", async () => {
  const { user } = await openRoom("LOCKS", "Room password");
  await user.type(screen.getByLabelText("Your name"), "Marina");
  await user.type(screen.getByLabelText("Room password"), "globo");
  await user.click(press("Join the room"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "isn't the password",
  );
  await user.clear(screen.getByLabelText("Room password"));
  await user.type(screen.getByLabelText("Room password"), "mapa");
  await user.click(press("Join the room"));
  expect(await see("Marina (you)")).toBeVisible();
});

test("a full room says so instead of letting one more in", async () => {
  const { user } = await openRoom("TAKEN", "You're invited");
  await user.type(screen.getByLabelText("Your name"), "Irene");
  await user.click(press("Join the room"));
  expect(await see("This room is full.")).toBeVisible();
});

test("another browser takes the place back with one tap", async () => {
  const { user } = await openRoom("BACKS", "Take your place back");
  await user.click(press(/^🦉.*Irene/));
  expect(await see("4,424")).toBeVisible();
});

test("typing the same name says the place is waiting", async () => {
  const { user } = await openRoom("BACKS", "Take your place back");
  await user.type(screen.getByLabelText("Your name"), "irene");
  expect(screen.getByText("Welcome back!", { exact: false })).toBeVisible();
  await user.click(press("Take your place back"));
  expect(await see("4,424")).toBeVisible();
});

test("only a player who is joining sees a button spin, and only the one that was pressed", async () => {
  const { user } = await openRoom("BACKS", "Take your place back");
  const busy = () =>
    screen
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-busy") === "true");
  for (const kind of [
    RoomTask.GiveUpSeat,
    RoomTask.Create,
    RoomTask.PlaySolo,
  ]) {
    act(() => useApp.setState({ runningTask: { kind } }));
    expect(busy()).toEqual([]);
  }
  act(() => useApp.setState({ runningTask: undefined }));

  const turnstile = container.get("ITurnstileGateway");
  const seat = press(/Irene/);
  await user.clear(screen.getByLabelText("Your name"));
  await user.type(screen.getByLabelText("Your name"), "Marina");
  for (const button of [press("Join the room"), seat]) {
    const answer = Promise.withResolvers<TurnstileResult>();
    vi.spyOn(turnstile, "getToken").mockReturnValueOnce(answer.promise);
    await user.click(button);
    expect(busy()).toEqual([button]);
    await act(async () =>
      answer.resolve({ status: TurnstileStatus.Cancelled }),
    );
    expect(busy()).toEqual([]);
  }
});
