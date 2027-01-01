import { container } from "~/client/shared/container";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";

export type GameSoundService = {
  openingEndsAt: number;
  unlockGameSounds(): () => void;
  loadGameSounds(): Promise<void>;
  followMatch(before?: RoomPhase): void;
  toggleSoundEffects(): void;
  silenceGame(): void;
};

type Openings = { count: number };

type FinalClock = {
  phaseEndsAt?: number;
  timer?: ReturnType<typeof setTimeout>;
};

const ClockSeconds = 15;
const DoubleTickSeconds = 10;
const ShortestGapSeconds = 0.5;
const StallSeconds = 1;

export const createGameSoundService: ServiceCreator<GameSoundService> = (
  set,
  get,
) => {
  const openings: Openings = { count: 0 };
  const clock: FinalClock = {};

  return {
    openingEndsAt: 0,
    unlockGameSounds() {
      const gameSoundGateway = container.get("IGameSoundGateway");
      return gameSoundGateway.unlockOnTap();
    },
    async loadGameSounds() {
      const gameSoundGateway = container.get("IGameSoundGateway");
      await gameSoundGateway.load();
    },
    followMatch(before) {
      void _openRound(set, get, openings, before);
      _startClock(get, clock);
    },
    toggleSoundEffects() {
      const { hasSoundEffects, saveSound, silenceGame, hearVideo } = get();
      saveSound({ hasSoundEffects: !hasSoundEffects });
      if (!hasSoundEffects) return;
      silenceGame();
      hearVideo();
    },
    silenceGame() {
      const gameSoundGateway = container.get("IGameSoundGateway");
      gameSoundGateway.silence();
      openings.count += 1;
      set({ openingEndsAt: 0 });
    },
  };
};

async function _openRound(
  set: SetOwn<GameSoundService>,
  get: () => AppServices,
  openings: Openings,
  before?: RoomPhase,
) {
  const { room, silenceGame } = get();
  if (room?.phase !== RoomPhase.Loading) return;
  const isFirstRound = room.roundNumber === 1;
  const wasWaiting =
    before === RoomPhase.Lobby || before === RoomPhase.Finished;
  const isExpected = isFirstRound ? wasWaiting : before === RoomPhase.Reveal;
  if (!isExpected) return;
  silenceGame();
  const volume = _readEffectsVolume({ ...get(), isSoundRefused: false });
  if (volume === 0) return;
  const gameSoundGateway = container.get("IGameSoundGateway");
  const opening = openings.count;
  set({ openingEndsAt: Number.POSITIVE_INFINITY });
  const openingMs = await (isFirstRound
    ? gameSoundGateway.playStartChime(volume)
    : gameSoundGateway.playCountdown(volume));
  if (opening === openings.count) {
    set({ openingEndsAt: Date.now() + openingMs });
  }
}

function _startClock(get: () => AppServices, clock: FinalClock) {
  const { room, clockOffsetMs } = get();
  if (room?.phase !== RoomPhase.Guessing) return;
  const { phaseEndsAt } = room;
  const isRunning = phaseEndsAt === clock.phaseEndsAt;
  if (phaseEndsAt === undefined || isRunning) return;
  clearTimeout(clock.timer);
  clock.phaseEndsAt = phaseEndsAt;
  _waitTick(get, clock, phaseEndsAt - clockOffsetMs, ClockSeconds);
}

function _waitTick(
  get: () => AppServices,
  clock: FinalClock,
  endsAt: number,
  latest: number,
) {
  const left = _secondsTo(endsAt);
  const next = _findTick(Math.min(latest, left));
  if (next <= 0) return;
  clock.timer = setTimeout(
    () => _tick(get, clock, endsAt, next),
    (left - next) * 1000,
  );
}

function _tick(
  get: () => AppServices,
  clock: FinalClock,
  endsAt: number,
  secondsLeft: number,
) {
  const { room, guess } = get();
  const isOver =
    room?.phase !== RoomPhase.Guessing ||
    room.phaseEndsAt !== clock.phaseEndsAt;
  if (isOver) {
    clock.phaseEndsAt = undefined;
    return;
  }
  const isStalled = secondsLeft - _secondsTo(endsAt) >= StallSeconds;
  const volume = _readEffectsVolume(get());
  if (!isStalled && volume > 0 && !guess?.isConfirmed) {
    const gameSoundGateway = container.get("IGameSoundGateway");
    gameSoundGateway.playClockTick(volume, secondsLeft);
  }
  _waitTick(get, clock, endsAt, secondsLeft - ShortestGapSeconds);
}

function _readEffectsVolume(state: AppServices) {
  return state.hasSoundEffects ? readHeardVolume(state) : 0;
}

function _findTick(seconds: number) {
  const gap = seconds < DoubleTickSeconds ? ShortestGapSeconds : 1;
  return Math.floor(seconds / gap) * gap;
}

function _secondsTo(time: number) {
  return (time - Date.now()) / 1000;
}
