import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { container } from "~/client/shared/container";
import { Picture } from "~/modules/rooms/client/app/entities/Picture";
import {
  Playback,
  type VideoPlayer,
} from "~/modules/rooms/client/app/gateways/IVideoPlayerGateway";
import { createGameSoundService } from "~/modules/rooms/client/app/services/GameSoundService";
import { createPlayerService } from "~/modules/rooms/client/app/services/PlayerService";
import { createVideoService } from "~/modules/rooms/client/app/services/VideoService";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";
import {
  DefaultMatchOptions,
  VideoControl,
} from "~/modules/rooms/domain/match-options";
import { RoomPhase, VideoStatus } from "~/modules/rooms/domain/room-phase";
import {
  chimeMs,
  countdownMs,
  createGameSounds,
  createRoomDTO,
  openRound,
} from "~/tests/support/client-rooms";
import { createServiceStore } from "~/tests/support/create-service-store";

const host = {} as HTMLElement;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function openVideo(
  first: Playback,
  controls = DefaultMatchOptions.controls,
) {
  const save = vi.fn();
  const readPlayback = vi.fn(() => first);
  const player = {
    load: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    setSpeed: vi.fn(),
    mute: vi.fn(),
    unmute: vi.fn(),
    rename: vi.fn(),
    close: vi.fn(),
    readPlayback,
    readSeconds: vi.fn(() => openRound.startSeconds),
    readMuted: vi.fn(() => true),
  } satisfies VideoPlayer;
  const reportVideo = vi.fn(async () => {});
  container.register("IPlayerGateway", {
    load: () => ({
      isMuted: false,
      volume: 100,
      soloBest: 0,
      hasSoundEffects: true,
    }),
    save,
  });
  container.register("IVideoPlayerGateway", { open: async () => player });
  const sounds = createGameSounds();
  container.register("IGameSoundGateway", sounds);
  const store = createServiceStore(
    createPlayerService,
    createVideoService,
    createGameSoundService,
  );
  store.setState({
    reportVideo,
    room: createRoomDTO({
      phase: RoomPhase.Loading,
      round: openRound,
      options: { ...DefaultMatchOptions, controls },
    }),
  });
  await store.getState().showVideo(host, "Finding a street…");
  return { player, reportVideo, save, sounds, store };
}

test("the picture stays covered while YouTube shows the title", async () => {
  const { player, reportVideo, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(2_750);
  expect(store.getState().picture).toBe(Picture.Starting);
  expect(player.rename).toHaveBeenLastCalledWith("Finding a street…");
  vi.advanceTimersByTime(250);
  expect(store.getState().picture).toBe(Picture.Playing);
  expect(reportVideo).toHaveBeenCalledExactlyOnceWith(
    openRound.id,
    VideoStatus.Playing,
  );
  player.readPlayback.mockReturnValue(Playback.Paused);
  vi.advanceTimersByTime(250);
  expect(store.getState().picture).toBe(Picture.Starting);
  expect(player.play).toHaveBeenCalled();
});

test("a video that never starts asks for a tap, then counts as failed", async () => {
  const { player, reportVideo, store } = await openVideo(Playback.Waiting);
  vi.advanceTimersByTime(6_000);
  expect(store.getState().picture).toBe(Picture.Blocked);
  store.getState().playVideo();
  expect(player.play).toHaveBeenCalled();
  vi.advanceTimersByTime(8_000);
  expect(store.getState().picture).toBe(Picture.Failed);
  expect(reportVideo).toHaveBeenCalledExactlyOnceWith(
    openRound.id,
    VideoStatus.Failed,
  );
});

test("a player that opens after the round ended does not play over the answer", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  store.getState().closeVideo();
  const opening = store.getState().showVideo(host, "Finding a street…");
  store.setState({ room: createRoomDTO({ phase: RoomPhase.Reveal }) });
  await opening;
  expect(player.pause).toHaveBeenCalled();
});

test("a refused sound goes on muted, and the button brings it back", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  expect(player.unmute).toHaveBeenCalledOnce();
  player.readPlayback.mockReturnValue(Playback.Paused);
  player.readMuted.mockReturnValue(false);
  vi.advanceTimersByTime(250);
  expect(player.mute).toHaveBeenCalledOnce();
  expect(store.getState().isSoundRefused).toBe(true);
  player.readPlayback.mockReturnValue(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  store.getState().toggleSound();
  expect(store.getState()).toMatchObject({
    isMuted: false,
    isSoundRefused: false,
  });
  expect(player.unmute).toHaveBeenCalledTimes(2);
});

async function openRefused() {
  const video = await openVideo(Playback.Playing);
  function refuse() {
    video.player.readPlayback.mockReturnValue(Playback.Paused);
    video.player.readMuted.mockReturnValue(false);
    vi.advanceTimersByTime(250);
    video.player.readPlayback.mockReturnValue(Playback.Playing);
    video.player.readMuted.mockReturnValue(true);
  }
  vi.advanceTimersByTime(1_500);
  refuse();
  return { ...video, refuse };
}

test("a browser that pauses the video the moment it is heard has refused the sound", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  player.unmute.mockImplementation(() => {
    player.readPlayback.mockReturnValue(Playback.Paused);
    player.readMuted.mockReturnValue(false);
  });
  vi.advanceTimersByTime(1_750);
  expect(player.mute).toHaveBeenCalledOnce();
  expect(store.getState().isSoundRefused).toBe(true);
});

test("a refused sound comes back inside the next tap, even under the cover", async () => {
  const { player, store } = await openRefused();
  expect(store.getState().picture).toBe(Picture.Starting);
  expect(store.getState()).toMatchObject({ isMuted: false, volume: 100 });
  player.unmute.mockClear();
  store.getState().retrySound();
  expect(player.unmute).toHaveBeenCalledExactlyOnceWith(100);
  expect(store.getState().isSoundRefused).toBe(false);
  store.getState().retrySound();
  expect(player.unmute).toHaveBeenCalledOnce();
});

test("a browser that keeps refusing is asked three times, then only by the button", async () => {
  const { player, refuse, store } = await openRefused();
  player.unmute.mockClear();
  for (let tap = 0; tap < 5; tap += 1) {
    store.getState().retrySound();
    refuse();
  }
  expect(player.unmute).toHaveBeenCalledTimes(3);
  expect(store.getState().isSoundRefused).toBe(true);
  store.getState().toggleSound();
  expect(player.unmute).toHaveBeenCalledTimes(4);
});

test("each round asks for the sound again, and has its own three retries", async () => {
  const { player, refuse, store } = await openRefused();
  for (let tap = 0; tap < 3; tap += 1) {
    store.getState().retrySound();
    refuse();
  }
  await store.getState().showVideo(host, "");
  expect(store.getState().isSoundRefused).toBe(false);
  player.unmute.mockClear();
  vi.advanceTimersByTime(1_500);
  expect(player.unmute).toHaveBeenCalledExactlyOnceWith(100);
  refuse();
  store.getState().retrySound();
  expect(player.unmute).toHaveBeenCalledTimes(2);
});

test("a tap during the chime uses no retry, and the next one is heard at once", async () => {
  const { player, store } = await openRefused();
  player.unmute.mockClear();
  store.setState({ openingEndsAt: Date.now() + chimeMs });
  for (let tap = 0; tap < 5; tap += 1) store.getState().retrySound();
  expect(store.getState().isSoundRefused).toBe(true);
  vi.advanceTimersByTime(chimeMs);
  expect(player.unmute).not.toHaveBeenCalled();
  store.getState().retrySound();
  expect(player.unmute).toHaveBeenCalledOnce();
});

test("a retry on a video that is still paused plays it, and its delay is no refusal", async () => {
  const { player, store } = await openRefused();
  player.readPlayback.mockReturnValue(Playback.Paused);
  player.readMuted.mockReturnValue(false);
  player.play.mockClear();
  player.mute.mockClear();
  store.getState().retrySound();
  expect(player.play).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1_000);
  expect(player.mute).not.toHaveBeenCalled();
  expect(store.getState().isSoundRefused).toBe(false);
  vi.advanceTimersByTime(250);
  expect(player.mute).toHaveBeenCalledOnce();
  expect(store.getState().isSoundRefused).toBe(true);
});

test("the pause of the reveal is not undone by the sound, nor taken for a refusal", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  store.setState({ room: createRoomDTO({ phase: RoomPhase.Reveal }) });
  await store.getState().showVideo(host, "");
  player.readPlayback.mockReturnValue(Playback.Paused);
  player.readMuted.mockReturnValue(false);
  store.getState().changeVolume(40);
  expect(player.play).not.toHaveBeenCalled();
  store.setState({ room: createRoomDTO({ round: { ...openRound, id: 9 } }) });
  await store.getState().showVideo(host, "");
  vi.advanceTimersByTime(500);
  expect(store.getState().isSoundRefused).toBe(false);
  expect(player.mute).not.toHaveBeenCalled();
});

test("a retry saves nothing, as the player chose nothing", async () => {
  const { save, store } = await openRefused();
  store.getState().retrySound();
  expect(save).not.toHaveBeenCalled();
});

test("a tap elsewhere leaves a sound that the player muted alone", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  store.getState().toggleSound();
  player.unmute.mockClear();
  store.getState().retrySound();
  expect(player.unmute).not.toHaveBeenCalled();
  expect(store.getState().isMuted).toBe(true);
});

test("opening the volume keeps the sound that is on, and turns on the one that is not", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  store.getState().openVolume();
  expect(store.getState()).toMatchObject({
    isVolumeOpen: true,
    isMuted: false,
  });
  store.getState().toggleSound();
  store.getState().closeVolume();
  expect(store.getState()).toMatchObject({
    isVolumeOpen: false,
    isMuted: true,
  });
  store.getState().openVolume();
  expect(store.getState().isMuted).toBe(false);
  expect(player.unmute).toHaveBeenLastCalledWith(100);
});

test("the volume waits for the title, then follows the slider", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  store.getState().changeVolume(40);
  expect(player.unmute).not.toHaveBeenCalled();
  vi.advanceTimersByTime(3_000);
  expect(player.unmute).toHaveBeenLastCalledWith(40);
  store.getState().changeVolume(5);
  expect(player.unmute).toHaveBeenLastCalledWith(5);
  store.getState().toggleSound();
  expect(player.mute).toHaveBeenCalledOnce();
  expect(readHeardVolume(store.getState())).toBe(0);
  store.getState().toggleSound();
  expect(player.unmute).toHaveBeenLastCalledWith(5);
});

test("the video is heard only after the chime that opens the match", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  store.setState({ openingEndsAt: Date.now() + chimeMs });
  vi.advanceTimersByTime(3_500);
  expect(store.getState().picture).toBe(Picture.Playing);
  store.getState().changeVolume(40);
  vi.advanceTimersByTime(500);
  expect(player.unmute).not.toHaveBeenCalled();
  vi.advanceTimersByTime(500);
  expect(player.unmute).toHaveBeenCalledExactlyOnceWith(40);
});

test("the next round mutes a video that was heard, until its countdown ends", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  expect(player.unmute).toHaveBeenCalledOnce();
  expect(player.mute).not.toHaveBeenCalled();
  store.setState({ openingEndsAt: Date.now() + countdownMs });
  await store.getState().showVideo(host, "");
  expect(player.mute).toHaveBeenCalledBefore(player.load);
  vi.advanceTimersByTime(2_500);
  expect(player.unmute).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(250);
  expect(player.unmute).toHaveBeenCalledTimes(2);
  expect(store.getState().isSoundRefused).toBe(false);
});

test("the tap that turns the effects off is the one that the video is heard in", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  store.setState({ openingEndsAt: Date.now() + countdownMs });
  vi.advanceTimersByTime(2_000);
  expect(player.unmute).not.toHaveBeenCalled();
  store.getState().toggleSoundEffects();
  expect(player.unmute).toHaveBeenCalledExactlyOnceWith(100);
  vi.advanceTimersByTime(3_000);
  store.getState().toggleSoundEffects();
  store.getState().toggleSoundEffects();
  expect(player.unmute).toHaveBeenCalledOnce();
});

test("turning the effects off brings no sound that is muted, refused or too early", async () => {
  const early = await openVideo(Playback.Playing);
  early.store.setState({ openingEndsAt: Date.now() + countdownMs });
  vi.advanceTimersByTime(1_250);
  early.store.getState().toggleSoundEffects();
  expect(early.player.unmute).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(early.player.unmute).toHaveBeenCalledOnce();
  const muted = await openVideo(Playback.Playing);
  muted.store.setState({ openingEndsAt: Date.now() + countdownMs });
  muted.store.getState().toggleSound();
  vi.advanceTimersByTime(2_000);
  muted.store.getState().toggleSoundEffects();
  expect(muted.player.unmute).not.toHaveBeenCalled();
  const refused = await openRefused();
  refused.player.unmute.mockClear();
  refused.store.getState().toggleSoundEffects();
  expect(refused.player.unmute).not.toHaveBeenCalled();
  expect(refused.store.getState().isSoundRefused).toBe(true);
});

test("the sound button and the volume are the ones of the game's sounds too", async () => {
  const { sounds, store } = await openVideo(Playback.Playing);
  store.getState().changeVolume(40);
  store.getState().toggleSound();
  store.getState().toggleSound();
  expect(sounds.setVolume.mock.calls).toEqual([[40], [0], [40]]);
});

test("a slider dragged down to nothing comes back loud enough to hear", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  for (const volume of [60, 30, 2, 0]) store.getState().changeVolume(volume);
  expect(player.mute).toHaveBeenCalledOnce();
  expect(readHeardVolume(store.getState())).toBe(0);
  store.getState().toggleSound();
  expect(player.unmute).toHaveBeenLastCalledWith(20);
});

test("a video goes back to its start before its end, which shows other videos", async () => {
  const { player } = await openVideo(Playback.Playing);
  player.readSeconds.mockReturnValue(openRound.endSeconds);
  vi.advanceTimersByTime(250);
  expect(player.seek).toHaveBeenCalledWith(openRound.startSeconds);
});

test("a player that opens after the screen is gone is closed", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  store.getState().closeVideo();
  expect(player.close).toHaveBeenCalledOnce();
  const showing = store.getState().showVideo(host, "");
  store.getState().closeVideo();
  await showing;
  expect(player.close).toHaveBeenCalledTimes(2);
});

test("a skip stays inside the part of the video that was chosen", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  const { startSeconds, endSeconds } = openRound;
  vi.advanceTimersByTime(3_000);
  player.readSeconds.mockReturnValue(startSeconds + 30);
  store.getState().skipVideo(-5);
  expect(player.seek).toHaveBeenLastCalledWith(startSeconds + 25);
  await vi.advanceTimersByTimeAsync(2_250);
  player.readSeconds.mockReturnValue(startSeconds + 2);
  store.getState().skipVideo(-5);
  expect(player.seek).toHaveBeenLastCalledWith(startSeconds);
  await vi.advanceTimersByTimeAsync(2_250);
  player.readSeconds.mockReturnValue(endSeconds - 2);
  store.getState().skipVideo(5);
  expect(player.seek).toHaveBeenLastCalledWith(endSeconds);
});

test("quick skips add up, though YouTube answers late", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  for (let press = 0; press < 3; press += 1) store.getState().skipVideo(5);
  expect(player.seek).toHaveBeenLastCalledWith(openRound.startSeconds + 15);
});

test("the picture stays while a skip loads, unless it takes too long", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  store.getState().skipVideo(5);
  player.readPlayback.mockReturnValue(Playback.Waiting);
  vi.advanceTimersByTime(2_000);
  expect(store.getState().picture).toBe(Picture.Playing);
  vi.advanceTimersByTime(250);
  expect(store.getState().picture).toBe(Picture.Starting);
});

test("the speed goes around, and every round starts at the normal one", async () => {
  const { player, store } = await openVideo(Playback.Playing);
  vi.advanceTimersByTime(3_000);
  const chosen = [1, 2, 3, 4].map(() => {
    store.getState().changeSpeed();
    return store.getState().speed;
  });
  expect(chosen).toEqual([1.5, 2, 0.5, 1]);
  store.getState().changeSpeed();
  await store.getState().showVideo(host, "");
  expect(store.getState().speed).toBe(1);
  expect(player.setSpeed).toHaveBeenLastCalledWith(1);
});

test("nothing touches the video before it shows, or when the match forbids it", async () => {
  const early = await openVideo(Playback.Playing);
  early.store.getState().skipVideo(5);
  early.store.getState().changeSpeed();
  const hardcore = await openVideo(Playback.Playing, []);
  vi.advanceTimersByTime(3_000);
  hardcore.store.getState().skipVideo(5);
  hardcore.store.getState().changeSpeed();
  for (const { player } of [early, hardcore]) {
    expect(player.seek).not.toHaveBeenCalled();
    expect(player.setSpeed).not.toHaveBeenCalled();
  }
  const onlySpeed = await openVideo(Playback.Playing, [VideoControl.Speed]);
  vi.advanceTimersByTime(3_000);
  onlySpeed.store.getState().skipVideo(5);
  onlySpeed.store.getState().changeSpeed();
  expect(onlySpeed.player.seek).not.toHaveBeenCalled();
  expect(onlySpeed.player.setSpeed).toHaveBeenCalledWith(1.5);
});

test("a video that starts late shows by itself, with no tap", async () => {
  const { player, store } = await openVideo(Playback.Waiting);
  vi.advanceTimersByTime(6_000);
  expect(store.getState().picture).toBe(Picture.Blocked);
  player.readPlayback.mockReturnValue(Playback.Playing);
  vi.advanceTimersByTime(250);
  expect(store.getState().picture).toBe(Picture.Starting);
  vi.advanceTimersByTime(3_000);
  expect(store.getState().picture).toBe(Picture.Playing);
  expect(player.play).not.toHaveBeenCalled();
});

test("a video that starts after it counted as failed still shows", async () => {
  const { player, reportVideo, store } = await openVideo(Playback.Waiting);
  vi.advanceTimersByTime(14_000);
  expect(store.getState().picture).toBe(Picture.Failed);
  player.readPlayback.mockReturnValue(Playback.Playing);
  vi.advanceTimersByTime(250);
  expect(store.getState().picture).toBe(Picture.Starting);
  vi.advanceTimersByTime(3_000);
  expect(store.getState().picture).toBe(Picture.Playing);
  expect(reportVideo).toHaveBeenLastCalledWith(
    openRound.id,
    VideoStatus.Playing,
  );
});
