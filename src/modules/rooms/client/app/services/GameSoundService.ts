import { container } from "~/client/shared/container";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";

export type GameSoundService = {
  startChimeEndsAt: number;
  unlockGameSounds(): () => void;
  loadGameSounds(): Promise<void>;
  followMatch(before?: RoomPhase): void;
  silenceGame(): void;
};

type MatchStart = { chimes: number };

type RoundCountdown = {
  phaseEndsAt?: number;
  timer?: ReturnType<typeof setTimeout>;
};

const ClockSeconds = 30;
const FinalSeconds = 5;
const ShortestGapSeconds = 0.5;
const StallSeconds = 1;

export const createGameSoundService: ServiceCreator<GameSoundService> = (
  set,
  get,
) => {
  const start: MatchStart = { chimes: 0 };
  const countdown: RoundCountdown = {};

  return {
    startChimeEndsAt: 0,
    unlockGameSounds() {
      const gameSoundGateway = container.get("IGameSoundGateway");
      return gameSoundGateway.unlockOnTap();
    },
    async loadGameSounds() {
      const gameSoundGateway = container.get("IGameSoundGateway");
      await gameSoundGateway.load();
    },
    followMatch(before) {
      void _chimeAtStart(set, get, start, before);
      _countDown(get, countdown);
    },
    silenceGame() {
      const gameSoundGateway = container.get("IGameSoundGateway");
      gameSoundGateway.silence();
      start.chimes += 1;
      set({ startChimeEndsAt: 0 });
    },
  };
};

async function _chimeAtStart(
  set: SetOwn<GameSoundService>,
  get: () => AppServices,
  start: MatchStart,
  before?: RoomPhase,
) {
  const { room } = get();
  const wasWaiting =
    before === RoomPhase.Lobby || before === RoomPhase.Finished;
  const isFirstRound =
    room?.phase === RoomPhase.Loading && room.roundNumber === 1;
  const volume = readHeardVolume(get());
  if (!wasWaiting || !isFirstRound || volume === 0) return;
  const gameSoundGateway = container.get("IGameSoundGateway");
  start.chimes += 1;
  const chime = start.chimes;
  set({ startChimeEndsAt: Number.POSITIVE_INFINITY });
  const chimeMs = await gameSoundGateway.playStartChime(volume);
  if (chime === start.chimes) set({ startChimeEndsAt: Date.now() + chimeMs });
}

function _countDown(get: () => AppServices, countdown: RoundCountdown) {
  const { room, clockOffsetMs } = get();
  if (room?.phase !== RoomPhase.Guessing) return;
  const { phaseEndsAt } = room;
  const isRunning = phaseEndsAt === countdown.phaseEndsAt;
  if (phaseEndsAt === undefined || isRunning) return;
  clearTimeout(countdown.timer);
  countdown.phaseEndsAt = phaseEndsAt;
  _waitTick(get, countdown, phaseEndsAt - clockOffsetMs, ClockSeconds);
}

function _waitTick(
  get: () => AppServices,
  countdown: RoundCountdown,
  endsAt: number,
  latest: number,
) {
  const left = _secondsTo(endsAt);
  const next = _findTick(Math.min(latest, left));
  if (next <= 0) return;
  countdown.timer = setTimeout(
    () => _tick(get, countdown, endsAt, next),
    (left - next) * 1000,
  );
}

function _tick(
  get: () => AppServices,
  countdown: RoundCountdown,
  endsAt: number,
  secondsLeft: number,
) {
  const { room, guess } = get();
  const isOver =
    room?.phase !== RoomPhase.Guessing ||
    room.phaseEndsAt !== countdown.phaseEndsAt;
  if (isOver) {
    countdown.phaseEndsAt = undefined;
    return;
  }
  const isStalled = secondsLeft - _secondsTo(endsAt) >= StallSeconds;
  const volume = readHeardVolume(get());
  if (!isStalled && volume > 0 && !guess?.isConfirmed) {
    const gameSoundGateway = container.get("IGameSoundGateway");
    gameSoundGateway.playClockTick(volume, secondsLeft);
  }
  _waitTick(get, countdown, endsAt, secondsLeft - ShortestGapSeconds);
}

function _findTick(seconds: number) {
  const gap = seconds < FinalSeconds ? ShortestGapSeconds : 1;
  return Math.floor(seconds / gap) * gap;
}

function _secondsTo(time: number) {
  return (time - Date.now()) / 1000;
}
