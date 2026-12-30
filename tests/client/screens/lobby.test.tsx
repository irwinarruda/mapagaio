import { act, screen, within } from "@testing-library/react";
import { findDemoRoom } from "~/client/mock/db";
import { me } from "~/client/mock/friends";
import { useApp } from "~/client/shared/stores/app";
import { VideoControl } from "~/modules/rooms/domain/match-options";
import { Light, Movement } from "~/modules/videos/domain/video-kind";
import { openRoom, press, see } from "~/tests/support/open-app";

const options = () => useApp.getState().room?.options;

test("the host turns a kind of video off, but never the last one", async () => {
  const { user } = await openRoom("LOBBY", "Start match");
  await user.click(press("Drone"));
  await user.click(press("Driving"));
  expect(options()?.movements).toEqual([Movement.Walking]);
  await user.click(press("Walking"));
  expect(options()?.movements).toEqual([Movement.Walking]);
  await user.click(press("Day"));
  expect(options()?.lights).toEqual([Light.Night]);
});

test("the host chooses the rounds and the place, and is told when videos are too few", async () => {
  const { user } = await openRoom("LOBBY", "Start match");
  await user.click(screen.getByLabelText("Rounds"));
  await user.click(await screen.findByRole("option", { name: "20" }));
  expect(options()?.rounds).toBe(20);
  expect(screen.getByRole("status")).toHaveTextContent(
    /Videos with these options: \d+\. Widen the options/,
  );
  expect(press("Start match")).toBeDisabled();
});

test("the host closes the room with a password, opens it to all and turns the chat off", async () => {
  const { user } = await openRoom("LOBBY", "Start match");
  const settings = () => useApp.getState().room?.settings;
  await user.type(screen.getByLabelText("Password"), " mapa {Enter}");
  expect(settings()).toMatchObject({ hasPassword: true, password: "mapa" });
  await user.click(press("Public"));
  expect(settings()?.isPublic).toBe(true);
  await user.click(screen.getByRole("checkbox", { name: /Chat/ }));
  expect(settings()?.hasChat).toBe(false);
  expect(screen.queryByPlaceholderText("Say something")).toBeNull();
});

test("a guest reads what the host chose, with nothing that looks like a button", async () => {
  await openRoom("GUEST", "Waiting for Tom to start");
  act(() => {
    findDemoRoom("GUEST").change((room) => {
      room.setOptions(room.hostId, {
        ...room.options,
        location: { scope: "country", country: "BR" },
        movements: [Movement.Drone],
        controls: [],
      });
    });
  });
  const summary = (await see("Tom chooses the match"))?.closest("section");
  if (!summary) throw new Error("The summary is not there.");
  for (const words of ["🇧🇷 Brazil", "1 min", "Drone", "None, hardcore"]) {
    expect(within(summary).getByText(words)).toBeVisible();
  }
  expect(within(summary).queryAllByRole("button")).toEqual([]);
  expect(within(summary).queryAllByRole("combobox")).toEqual([]);
});

test("a guest becomes the host when the host leaves", async () => {
  await openRoom("GUEST", "Waiting for Tom to start");
  act(() => {
    findDemoRoom("GUEST").change((room, now) => room.leave(room.hostId, now));
  });
  act(() => {
    findDemoRoom("GUEST").change((room, now) => {
      while (room.hostId !== me.id) room.leave(room.hostId, now);
    });
  });
  expect(press("Start match")).toBeEnabled();
  expect(options()?.controls).toContain(VideoControl.Skip);
});
