import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { container } from "~/client/shared/container";
import type { IPlayerGateway } from "~/modules/rooms/client/app/gateways/IPlayerGateway";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import {
  chimeMs,
  countdownMs,
  createGameSounds,
  createRoomDTO,
  createRoomRepository,
  ManualRoomStream,
  openRound,
} from "~/tests/support/client-rooms";
import { createAppStore } from "~/tests/support/create-service-store";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const range = (from: number, to: number) =>
  Array.from({ length: from - to + 1 }, (_, index) => from - index);
const doubleTicks = Array.from({ length: 20 }, (_, index) => 10 - index / 2);
const lastSeconds = [...range(15, 11), ...doubleTicks];

async function openMatch() {
  const sounds = createGameSounds();
  const stream = new ManualRoomStream();
  const save = vi.fn<IPlayerGateway["save"]>();
  container.register("IGameSoundGateway", sounds);
  container.register("IRoomRepository", createRoomRepository());
  container.register("IRoomStreamGateway", stream);
  container.register("IPlayerGateway", {
    load: () => ({
      isMuted: false,
      volume: 60,
      soloBest: 0,
      hasSoundEffects: true,
    }),
    save,
  });
  const store = createAppStore();
  store.getState().loadPlayer();
  await store.getState().enterRoom("ABCDE");
  function hear(phase: RoomPhase, change: Partial<RoomDTO> = {}) {
    stream.handlers?.onRoom(
      createRoomDTO({ phase, roundNumber: 1, round: openRound, ...change }),
    );
  }
  function guessFor(seconds: number) {
    const phaseEndsAt = Date.now() + seconds * 1000;
    hear(RoomPhase.Guessing, { phaseEndsAt });
    return phaseEndsAt;
  }
  function readTicks() {
    return sounds.playClockTick.mock.calls.map(([, seconds]) => seconds);
  }
  return { guessFor, hear, readTicks, save, sounds, store };
}

test("the chime opens the match once, and not each round", async () => {
  const { hear, sounds, store } = await openMatch();
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  expect(sounds.playStartChime).toHaveBeenCalledExactlyOnceWith(60);
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState().openingEndsAt).toBe(Date.now() + chimeMs);
  hear(RoomPhase.Loading, { round: { ...openRound, id: 8 } });
  hear(RoomPhase.Guessing);
  hear(RoomPhase.Reveal);
  hear(RoomPhase.Loading, { roundNumber: 2 });
  expect(sounds.playStartChime).toHaveBeenCalledOnce();
  hear(RoomPhase.Finished);
  hear(RoomPhase.Loading);
  expect(sounds.playStartChime).toHaveBeenCalledTimes(2);
});

test("a countdown opens each round after the first, once", async () => {
  const { hear, sounds, store } = await openMatch();
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  hear(RoomPhase.Guessing);
  expect(sounds.playCountdown).not.toHaveBeenCalled();
  for (const roundNumber of [2, 3]) {
    sounds.playCountdown.mockClear();
    hear(RoomPhase.Reveal, { roundNumber: roundNumber - 1 });
    hear(RoomPhase.Loading, { roundNumber });
    expect(store.getState().openingEndsAt).toBe(Number.POSITIVE_INFINITY);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().openingEndsAt).toBe(Date.now() + countdownMs);
    const replaced = { ...openRound, id: 20 + roundNumber };
    hear(RoomPhase.Loading, { roundNumber, round: replaced });
    hear(RoomPhase.Guessing, { roundNumber });
    hear(RoomPhase.Loading, { roundNumber });
    expect(sounds.playCountdown).toHaveBeenCalledExactlyOnceWith(60);
  }
  expect(sounds.playStartChime).toHaveBeenCalledOnce();
});

test("a refusal of the round before does not cost the next one its countdown", async () => {
  const { hear, sounds, store } = await openMatch();
  hear(RoomPhase.Reveal);
  store.setState({ isSoundRefused: true });
  hear(RoomPhase.Loading, { roundNumber: 2 });
  expect(sounds.playCountdown).toHaveBeenCalledExactlyOnceWith(60);
  store.getState().toggleSound();
  store.getState().toggleSound();
  expect(store.getState().isMuted).toBe(true);
  hear(RoomPhase.Reveal);
  store.setState({ isSoundRefused: true });
  hear(RoomPhase.Loading, { roundNumber: 3 });
  expect(sounds.playCountdown).toHaveBeenCalledOnce();
});

test("a round that starts during an opening ends it, and hears only its own", async () => {
  const { hear, sounds, store } = await openMatch();
  const late = Promise.withResolvers<number>();
  sounds.playStartChime.mockReturnValueOnce(late.promise);
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  hear(RoomPhase.Reveal);
  sounds.silence.mockClear();
  hear(RoomPhase.Loading, { roundNumber: 2 });
  expect(sounds.silence).toHaveBeenCalledBefore(sounds.playCountdown);
  await vi.advanceTimersByTimeAsync(0);
  const ends = Date.now() + countdownMs;
  late.resolve(chimeMs);
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState().openingEndsAt).toBe(ends);
  store.getState().toggleSound();
  hear(RoomPhase.Reveal);
  hear(RoomPhase.Loading, { roundNumber: 3 });
  expect(sounds.silence).toHaveBeenCalledTimes(2);
  expect(store.getState().openingEndsAt).toBe(0);
});

test("without the effects nothing plays and the video does not wait", async () => {
  const { guessFor, hear, readTicks, save, sounds, store } = await openMatch();
  store.getState().toggleSoundEffects();
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({ hasSoundEffects: false, isMuted: false }),
  );
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  hear(RoomPhase.Reveal);
  hear(RoomPhase.Loading, { roundNumber: 2 });
  expect(store.getState().openingEndsAt).toBe(0);
  guessFor(15);
  vi.advanceTimersByTime(2_500);
  expect(sounds.playStartChime).not.toHaveBeenCalled();
  expect(sounds.playCountdown).not.toHaveBeenCalled();
  expect(readTicks()).toEqual([]);
  store.getState().toggleSoundEffects();
  vi.advanceTimersByTime(1_000);
  expect(readTicks()).toEqual([12]);
});

test("turning the effects off cuts what plays and lets the video be heard", async () => {
  const { hear, sounds, store } = await openMatch();
  const late = Promise.withResolvers<number>();
  sounds.playCountdown.mockReturnValueOnce(late.promise);
  hear(RoomPhase.Reveal);
  hear(RoomPhase.Loading, { roundNumber: 2 });
  sounds.silence.mockClear();
  store.getState().toggleSoundEffects();
  expect(sounds.silence).toHaveBeenCalledOnce();
  late.resolve(countdownMs);
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState()).toMatchObject({ openingEndsAt: 0, isMuted: false });
});

test("the video waits for a chime that is slow to start, and for no other", async () => {
  const { hear, sounds, store } = await openMatch();
  const late = Promise.withResolvers<number>();
  sounds.playStartChime.mockReturnValueOnce(late.promise);
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  await vi.advanceTimersByTimeAsync(900);
  expect(store.getState().openingEndsAt).toBe(Number.POSITIVE_INFINITY);
  late.resolve(chimeMs);
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState().openingEndsAt).toBe(Date.now() + chimeMs);
  const left = Promise.withResolvers<number>();
  sounds.playStartChime.mockReturnValueOnce(left.promise);
  hear(RoomPhase.Finished);
  hear(RoomPhase.Loading);
  store.getState().closeRoom();
  left.resolve(chimeMs);
  await vi.advanceTimersByTimeAsync(0);
  expect(store.getState().openingEndsAt).toBe(0);
});

test("who reloads or wakes up in the middle hears no chime", async () => {
  const { hear, sounds } = await openMatch();
  hear(RoomPhase.Loading);
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading, { roundNumber: 3 });
  expect(sounds.playStartChime).not.toHaveBeenCalled();
  expect(sounds.playCountdown).not.toHaveBeenCalled();
});

test("a silent player gets no chime, no countdown and no clock, and the video does not wait", async () => {
  const { guessFor, hear, sounds, store } = await openMatch();
  store.getState().toggleSound();
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  hear(RoomPhase.Reveal);
  hear(RoomPhase.Loading, { roundNumber: 2 });
  guessFor(30);
  vi.advanceTimersByTime(30_000);
  expect(sounds.playCountdown).not.toHaveBeenCalled();
  expect(sounds.playStartChime).not.toHaveBeenCalled();
  expect(sounds.playClockTick).not.toHaveBeenCalled();
  expect(store.getState().openingEndsAt).toBe(0);
});

test("the clock is silent until 15 seconds, ticks once a second until 10, and then twice", async () => {
  const { guessFor, readTicks, sounds } = await openMatch();
  guessFor(60);
  vi.advanceTimersByTime(44_999);
  expect(readTicks()).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(sounds.playClockTick).toHaveBeenCalledExactlyOnceWith(60, 15);
  for (let second = 14; second >= 10; second -= 1) {
    vi.advanceTimersByTime(1_000);
    expect(readTicks()).toEqual(range(15, second));
  }
  vi.advanceTimersByTime(500);
  expect(readTicks()).toEqual([...range(15, 10), 9.5]);
  vi.advanceTimersByTime(20_000);
  expect(readTicks()).toEqual(lastSeconds);
});

test("a round shorter than the clock ticks from its start", async () => {
  const { guessFor, readTicks } = await openMatch();
  guessFor(12);
  vi.advanceTimersByTime(20_000);
  expect(readTicks()).toEqual(lastSeconds.slice(3));
});

test("snapshots that correct the time neither repeat a tick nor move it", async () => {
  const { guessFor, hear, readTicks } = await openMatch();
  const phaseEndsAt = guessFor(30);
  for (let snapshot = 0; snapshot < 300; snapshot += 1) {
    vi.advanceTimersByTime(100);
    const serverNow = Date.now() + (snapshot % 2 === 0 ? 80 : -80);
    hear(RoomPhase.Guessing, { phaseEndsAt, serverNow });
  }
  expect(readTicks()).toEqual(lastSeconds);
});

test("a late timer plays its own tick, and the next one is on time", async () => {
  const { guessFor, readTicks } = await openMatch();
  guessFor(12);
  const start = Date.now();
  vi.advanceTimersByTime(0);
  vi.setSystemTime(start + 300);
  vi.advanceTimersByTime(1_000);
  expect(readTicks()).toEqual([12, 11]);
  vi.advanceTimersByTime(690);
  expect(readTicks()).toEqual([12, 11]);
  vi.advanceTimersByTime(10);
  expect(readTicks()).toEqual([12, 11, 10]);
});

test("a computer that slept skips the ticks it missed", async () => {
  const { guessFor, readTicks } = await openMatch();
  guessFor(15);
  const start = Date.now();
  vi.advanceTimersByTime(0);
  vi.setSystemTime(start + 9_700);
  vi.advanceTimersByTime(1_000);
  expect(readTicks()).toEqual([15]);
  vi.advanceTimersByTime(300);
  expect(readTicks()).toEqual([15, 4]);
});

test("a snapshot after the last tick does not repeat it", async () => {
  const { guessFor, hear, readTicks } = await openMatch();
  const phaseEndsAt = guessFor(3);
  vi.advanceTimersByTime(2_600);
  const serverNow = Date.now() - 400;
  hear(RoomPhase.Guessing, { phaseEndsAt, serverNow });
  vi.advanceTimersByTime(2_000);
  expect(readTicks()).toEqual([3, 2.5, 2, 1.5, 1, 0.5]);
});

test("a confirmed pin stops the clock, and one that failed brings it back", async () => {
  const { guessFor, readTicks, store } = await openMatch();
  guessFor(15);
  vi.advanceTimersByTime(2_000);
  const pin = { lat: 1, lng: 2, roundId: openRound.id };
  store.setState({ guess: { ...pin, isConfirmed: true } });
  vi.advanceTimersByTime(3_000);
  expect(readTicks()).toEqual([15, 14, 13]);
  store.setState({ guess: { ...pin, isConfirmed: false } });
  vi.advanceTimersByTime(1_000);
  expect(readTicks()).toEqual([15, 14, 13, 9.5, 9]);
});

test("the clock stops with the round, and the next round has its own", async () => {
  const { guessFor, hear, readTicks } = await openMatch();
  guessFor(15);
  vi.advanceTimersByTime(1_000);
  hear(RoomPhase.Reveal);
  vi.advanceTimersByTime(5_000);
  expect(readTicks()).toEqual([15, 14]);
  guessFor(3);
  vi.advanceTimersByTime(1_000);
  expect(readTicks()).toEqual([15, 14, 3, 2.5, 2]);
});

test("a round with no limit has no clock", async () => {
  const { hear, readTicks } = await openMatch();
  hear(RoomPhase.Guessing);
  vi.advanceTimersByTime(300_000);
  expect(readTicks()).toEqual([]);
});

test("leaving silences what is playing", async () => {
  const { guessFor, hear, readTicks, sounds, store } = await openMatch();
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  guessFor(15);
  vi.advanceTimersByTime(1_000);
  await store.getState().leaveRoom();
  expect(sounds.silence).toHaveBeenCalled();
  expect(store.getState().openingEndsAt).toBe(0);
  vi.advanceTimersByTime(5_000);
  expect(readTicks()).toEqual([15, 14]);
});

test("every way out of a room silences it, and coming back to it does not", async () => {
  const { hear, sounds, store } = await openMatch();
  hear(RoomPhase.Lobby);
  hear(RoomPhase.Loading);
  sounds.silence.mockClear();
  await store.getState().enterRoom("ABCDE");
  expect(sounds.silence).not.toHaveBeenCalled();
  const other = store.getState().enterRoom("OTHER");
  expect(sounds.silence).toHaveBeenCalledOnce();
  await other;
  expect(sounds.silence).toHaveBeenCalledOnce();
});
