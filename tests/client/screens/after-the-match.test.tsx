import { screen } from "@testing-library/react";
import { container } from "~/client/shared/container";
import { openRoom, pass, press, see } from "~/tests/support/open-app";

test("leaving a match keeps the place, and the first screen leads back", async () => {
  const { user } = await openRoom("PLACE", "The real place");
  await user.click(press("Leave the match"));
  expect(await see("Your place and your points are kept")).toBeVisible();
  const [, confirm] = screen.getAllByRole("button", {
    name: "Leave the match",
    hidden: true,
  });
  if (confirm) await user.click(confirm);
  expect(await see("Your place is still there")).toBeVisible();
  await user.click(press("Go back"));
  expect(await see("4,424")).toBeVisible();
});

test("the winner's result is copied where nothing can share it", async () => {
  const { user } = await openRoom("FINAL", "You win!");
  const copy = vi.fn(async (_text: string) => {});
  container.register("IShareGateway", {
    canShare: () => false,
    share: vi.fn(),
    copy,
  });
  await user.click(press("Share the result"));
  expect(screen.getByText("Result copied")).toBeVisible();
  expect(copy.mock.lastCall?.[0]).toMatch(
    /^🏆 Irene wins!\n🥇 🦉 Irene: [\d,]+\n🥈 🦊 Tom: /,
  );
  await pass(2_100);
  expect(press("Share the result")).toBeVisible();
});

test("a phone opens its own share sheet instead", async () => {
  const { user } = await openRoom("FINAL", "You win!");
  const share = vi.fn(async () => {});
  const copy = vi.fn(async () => {});
  container.register("IShareGateway", { canShare: () => true, share, copy });
  await user.click(press("Share the result"));
  expect(share).toHaveBeenCalledOnce();
  expect(copy).not.toHaveBeenCalled();
});

test("a guest sees the podium, their own place and who starts again", async () => {
  await openRoom("ARENA", "Your place");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("wins!");
  expect(screen.getByText("Tom can start another match")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Play again" })).toBeNull();
});
