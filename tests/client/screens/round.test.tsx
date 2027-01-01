import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { bootstrapDevContainer } from "~/client/shared/container/dev";
import { useApp } from "~/client/shared/stores/app";
import { clickMap } from "~/tests/support/fake-map";
import { dropPin, openRoom, pass, press, see } from "~/tests/support/open-app";

const coverMs = 3_500;

function cover() {
  return screen.getByTestId("video-cover");
}

function video() {
  return document.querySelector("iframe")?.contentDocument?.body.textContent;
}

function slideVolume(value: number) {
  const slider = screen.getByRole("slider", { name: "Volume", hidden: true });
  fireEvent.change(slider, { target: { value } });
  return slider;
}

function chat() {
  return screen.queryByRole("region", { name: "Chat" });
}

test("friends talk, guess, and the round waits for the last pin", async () => {
  const { user } = await openRoom("LOBBY", "Start match");
  await user.type(
    screen.getByPlaceholderText("Say something"),
    "Ready?{Enter}",
  );
  await pass(1_300);
  expect(screen.getByText("Boa!")).toBeVisible();
  await user.click(press("Start match"));
  await pass(coverMs);
  await dropPin(user);
  await user.keyboard("{Escape}");
  await pass(8_000);
  expect(screen.getByLabelText(/3 of 4 guessed/)).toBeInTheDocument();
  await user.click(press("Confirm guess"));
  expect(await see("The real place")).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
});

test("the map opens and closes by button and by key", async () => {
  const { user } = await openRoom("ALONE", "Make a guess");
  const map = screen.getByTestId("match-map");
  await user.keyboard("m");
  expect(map).toHaveAttribute("data-mode", "open");
  await user.keyboard("{Escape}");
  expect(map).toHaveAttribute("data-mode", "small");
  await user.click(press("Make a guess"));
  expect(map).toHaveAttribute("data-mode", "open");
  await user.click(
    within(map).getByRole("button", { name: "Back to the video" }),
  );
  expect(map).toHaveAttribute("data-mode", "small");
});

test("a pin moves until it is confirmed", async () => {
  const { user } = await openRoom("ROUND", "Make a guess");
  await dropPin(user, { lat: 10, lng: 20 });
  const pin = screen.getByRole("img", { name: "Your pin" });
  expect(pin).toHaveAttribute("data-place", "10, 20");
  act(() => clickMap({ lat: 30, lng: 40 }));
  expect(pin).toHaveAttribute("data-place", "30, 40");
  await user.click(press("Confirm guess"));
  expect(useApp.getState().guess?.isConfirmed).toBe(true);
});

test("the chat has a way out, makes room for the answer and keeps the draft", async () => {
  const { user } = await openRoom("ROUND", "Make a guess");
  await user.click(press("Chat"));
  expect(chat()).toBeInTheDocument();
  await user.click(press("Close the chat"));
  await waitFor(() => expect(chat()).toBeNull());
  await user.click(press("Chat"));
  await user.type(screen.getByPlaceholderText("Say something"), "Half a tho");
  await pass(61_000);
  expect(screen.getByText("The real place")).toBeVisible();
  await waitFor(() => expect(chat()).toBeNull());
  await user.click(press("Chat"));
  expect(screen.getByPlaceholderText("Say something")).toHaveValue(
    "Half a tho",
  );
}, 15_000);

test("a room with the chat off shows none of it", async () => {
  const { user } = await openRoom("QUIET", "Player limit");
  expect(screen.queryByPlaceholderText("Say something")).toBeNull();
  await user.click(press("Start match"));
  await pass(coverMs);
  expect(press("Make a guess")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Chat" })).toBeNull();
});

test("a player rewinds and changes the speed of the video", async () => {
  const { user } = await openRoom("ALONE", "Make a guess");
  const back = press("Back 5 seconds");
  expect(back).toBeDisabled();
  await pass(coverMs);
  expect(cover()).toHaveClass("opacity-0");
  await user.click(back);
  expect(cover()).toHaveClass("opacity-0");
  await user.click(press("Speed: 1×"));
  await user.keyboard("s");
  expect(press("Speed: 2×")).toBeVisible();
  await pass(300);
  expect(video()).toMatch(/^YouTube [\w-]{11} at \d+s, 2x,/);
});

test("a player sets the volume, mutes it, and finds it as it was", async () => {
  const { user } = await openRoom("ALONE", "Make a guess");
  await pass(coverMs);
  expect(video()).toContain("volume 100");
  const slider = slideVolume(35);
  await pass(300);
  expect(video()).toContain("volume 35");
  await user.click(press("Mute"));
  await pass(300);
  expect(video()).toContain("muted");
  expect(slider).toHaveValue("0");
  await user.click(press("Unmute"));
  await pass(300);
  expect(video()).toContain("volume 35");
  useApp.setState({ volume: 100 });
  useApp.getState().loadPlayer();
  expect(slider).toHaveValue("35");
});

test("a player saved before there was a volume keeps the name", () => {
  const profile = { name: "Irene", emoji: "🦉" };
  const saved = { profile, isMuted: true, soloBest: 0.5 };
  localStorage.setItem("mapagaio-player", JSON.stringify(saved));
  bootstrapDevContainer();
  useApp.getState().loadPlayer();
  expect(useApp.getState()).toMatchObject({ ...saved, volume: 100 });
});

test("a player turns the effects off, and only them, for the next games too", async () => {
  const { user } = await openRoom("ALONE", "Make a guess");
  await pass(coverMs);
  const effects = screen.getByRole("switch", { name: "Sound effects" });
  expect(effects).toBeChecked();
  await user.click(effects);
  await pass(300);
  expect(effects).not.toBeChecked();
  expect(video()).toContain("volume 100");
  expect(press("Mute")).toBeVisible();
  slideVolume(35);
  useApp.setState({ hasSoundEffects: true });
  useApp.getState().loadPlayer();
  expect(useApp.getState()).toMatchObject({
    hasSoundEffects: false,
    volume: 35,
  });
});

test("one saved answer that broke does not take the others with it", () => {
  const profile = { name: "Irene", emoji: "🦉" };
  const broken = { profile, volume: 900, soloBest: "much", lastRoomCode: 7 };
  localStorage.setItem("mapagaio-player", JSON.stringify(broken));
  bootstrapDevContainer();
  useApp.getState().loadPlayer();
  expect(useApp.getState()).toMatchObject({
    profile,
    isMuted: false,
    volume: 100,
    hasSoundEffects: true,
    soloBest: 0,
    lastRoomCode: undefined,
  });
});

test("a key held down, or pressed in a dialog, is no shortcut", async () => {
  const { user } = await openRoom("ROUND", "Make a guess");
  const map = screen.getByTestId("match-map");
  await user.keyboard("{m>5/}");
  expect(map).toHaveAttribute("data-mode", "open");
  await user.keyboard("m");
  await user.click(press("Leave the match"));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  screen.getByRole("button", { name: "Keep playing" }).focus();
  await user.keyboard("m");
  expect(map).toHaveAttribute("data-mode", "small");
});

test("a hardcore match is chosen in the lobby and leaves only the video", async () => {
  const { user } = await openRoom("LOBBY", "Start match");
  const controls = screen.getByRole("group", { name: "Video controls" });
  await user.click(
    within(controls).getByRole("button", { name: /Back and ahead/ }),
  );
  await user.click(within(controls).getByRole("button", { name: /Speed/ }));
  expect(screen.getByText(/Hardcore: the video just plays/)).toBeVisible();
  await user.click(press("Start match"));
  await pass(coverMs + 1_000);
  expect(cover()).toHaveClass("opacity-0");
  expect(screen.queryByRole("button", { name: /Speed/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /5 seconds/ })).toBeNull();
});

test("the video turns only while it plays, and the next one starts straight", async () => {
  const { user } = await openRoom("ALONE", "Make a guess");
  const frame = cover().parentElement ?? document.body;
  Object.defineProperties(frame, {
    clientWidth: { value: 400 },
    clientHeight: { value: 900 },
  });
  function drag() {
    fireEvent.pointerDown(frame, { clientX: 200 });
    fireEvent.pointerMove(frame, { clientX: 300 });
    fireEvent.pointerUp(frame);
    return frame.style.getPropertyValue("--pan");
  }
  expect(drag()).toBe("0px");
  await pass(coverMs);
  expect(drag()).toBe("100px");
  await dropPin(user);
  await user.click(press("Confirm guess"));
  await user.click(press("Next round"));
  expect(frame.style.getPropertyValue("--pan")).toBe("0px");
});

test("a video the browser holds back plays with a tap", async () => {
  const { user } = await openRoom("BLOCK", "Finding a street…");
  await pass(6_500);
  await user.click(press("Play the video"));
  await pass(coverMs);
  expect(cover()).toHaveClass("opacity-0");
});

test("a player whose video fails can still guess", async () => {
  const { user } = await openRoom("FAILS", "The video won't play here");
  await pass(8_500);
  await dropPin(user);
  await user.click(press("Confirm guess"));
  await pass(9_000);
  expect(screen.getByText("The real place")).toBeVisible();
});

test("a pin placed without a connection stays, and the screen says why", async () => {
  const { user } = await openRoom("DROPS", "Reconnecting…");
  await dropPin(user);
  expect(await see("No connection to the game.")).toBeVisible();
  expect(screen.getByRole("img", { name: "Your pin" })).toBeInTheDocument();
});

test("the match speaks Portuguese too", async () => {
  const { user } = await openRoom("LOBBY", "Start match");
  await user.click(press("Language and appearance"));
  await user.click(await see("Português"));
  expect(await see("Começar partida")).toBeVisible();
  expect(document.documentElement).toHaveAttribute("lang", "pt-BR");
  expect(document.title).toBe("4 na sala · Mapagaio");
  await user.click(press("Sair"));
  expect(await see("Onde no mundo é isso?")).toBeVisible();
  expect(document.title).toContain("adivinhe a cidade pelo vídeo");
});

test("the reveal says what the points are out of, and what speed added", async () => {
  await openRoom("QUICK", "The real place");
  expect(screen.getByText("out of 5,500")).toBeVisible();
  expect(screen.getByText("442 of them for speed")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();
  expect(press("Chat")).toBeVisible();
});
