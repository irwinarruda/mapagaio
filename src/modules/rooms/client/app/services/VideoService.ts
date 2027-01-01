import { container } from "~/client/shared/container";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import { Picture } from "~/modules/rooms/client/app/entities/Picture";
import type { Sound } from "~/modules/rooms/client/app/gateways/IPlayerGateway";
import {
  Playback,
  type VideoPlayer,
} from "~/modules/rooms/client/app/gateways/IVideoPlayerGateway";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";
import { VideoControl } from "~/modules/rooms/domain/match-options";
import { VideoStatus } from "~/modules/rooms/domain/room-phase";

export type VideoService = {
  picture: Picture;
  isSoundRefused: boolean;
  isVolumeOpen: boolean;
  speed: number;
  showVideo(host: HTMLElement, title: string): Promise<void>;
  playVideo(): void;
  closeVideo(): void;
  hearVideo(): void;
  toggleSound(): void;
  retrySound(): void;
  openVolume(): void;
  closeVolume(): void;
  changeVolume(volume: number): void;
  changeSpeed(): void;
  skipVideo(seconds: number): void;
};

type VideoSession = {
  player?: VideoPlayer;
  openings: number;
  soundRetries: number;
  resumingMs: number;
  timer?: ReturnType<typeof setInterval>;
  safeTitle: string;
  watched: { playedMs: number; waitedMs: number; isSoundDue: boolean };
  skip?: { target: number; leftMs: number };
};

export const SkipSeconds = 5;
const Speeds: readonly number[] = [1, 1.5, 2, 0.5];
const MaxSoundRetries = 3;
const ResumeMs = 1_000;
const VolumeAfterSilence = 20;
const PollMs = 250;
const SkipGraceMs = 2_000;
const ArrivalSeconds = 2;
const TitleMs = 3_000;
const BlockedMs = 6_000;
const FailedMs = 14_000;

export const createVideoService: ServiceCreator<VideoService> = (set, get) => {
  const session: VideoSession = {
    openings: 0,
    soundRetries: 0,
    resumingMs: 0,
    safeTitle: "",
    watched: { playedMs: 0, waitedMs: 0, isSoundDue: false },
  };

  return {
    picture: Picture.Starting,
    isSoundRefused: false,
    isVolumeOpen: false,
    speed: 1,
    async showVideo(host, title) {
      const { room } = get();
      const round = room?.round;
      if (!round) {
        session.player?.pause();
        return;
      }
      session.safeTitle = title;
      session.timer ??= setInterval(() => _poll(set, get, session), PollMs);
      session.soundRetries = 0;
      session.skip = undefined;
      set({ picture: Picture.Starting, isSoundRefused: false, speed: 1 });
      session.watched = {
        playedMs: 0,
        waitedMs: 0,
        isSoundDue: readHeardVolume(get()) > 0,
      };
      if (session.player) {
        session.resumingMs = ResumeMs;
        if (_isOpening(get())) session.player.mute();
        session.player.load(round);
        session.player.setSpeed(1);
        return;
      }
      session.openings += 1;
      const opening = session.openings;
      try {
        const videoPlayerGateway = container.get("IVideoPlayerGateway");
        const opened = await videoPlayerGateway.open(host, round, () => {
          if (opening === session.openings) _fail(set, get);
        });
        if (opening !== session.openings) {
          opened.close();
          return;
        }
        session.player = opened;
        opened.rename(title);
        const { room: current } = get();
        if (!current?.round) opened.pause();
      } catch {
        if (opening === session.openings) _fail(set, get);
      }
    },
    playVideo() {
      session.player?.play();
    },
    closeVideo() {
      session.openings += 1;
      clearInterval(session.timer);
      session.timer = undefined;
      session.player?.close();
      session.player = undefined;
      session.resumingMs = 0;
      set({ picture: Picture.Starting, isSoundRefused: false });
    },
    hearVideo() {
      if (session.watched.isSoundDue) _applySound(get, session);
    },
    toggleSound() {
      const { volume } = get();
      _hear(set, get, session, {
        isMuted: readHeardVolume(get()) > 0,
        volume,
      });
    },
    retrySound() {
      const { isSoundRefused } = get();
      const canRetry = session.soundRetries < MaxSoundRetries;
      if (!isSoundRefused || !canRetry || !_canBeHeard(get, session)) return;
      session.soundRetries += 1;
      set({ isSoundRefused: false });
      _applySound(get, session);
    },
    openVolume() {
      const { toggleSound } = get();
      set({ isVolumeOpen: true });
      if (readHeardVolume(get()) === 0) toggleSound();
    },
    closeVolume() {
      const { isVolumeOpen } = get();
      if (isVolumeOpen) set({ isVolumeOpen: false });
    },
    changeVolume(volume) {
      const { volume: current } = get();
      const isMuted = volume === 0;
      const kept = Math.max(current, VolumeAfterSilence);
      _hear(set, get, session, { isMuted, volume: isMuted ? kept : volume });
    },
    changeSpeed() {
      if (!_canUse(get, VideoControl.Speed)) return;
      const { speed: current } = get();
      const next = Speeds.indexOf(current) + 1;
      const speed = Speeds[next % Speeds.length] ?? 1;
      session.player?.setSpeed(speed);
      set({ speed });
    },
    skipVideo(seconds) {
      const { room } = get();
      const { player, skip } = session;
      const round = room?.round;
      if (!player || !round || !_canUse(get, VideoControl.Skip)) return;
      const from = skip?.target ?? player.readSeconds();
      const target = Math.min(
        round.endSeconds,
        Math.max(round.startSeconds, from + seconds),
      );
      session.skip = { target, leftMs: SkipGraceMs };
      player.seek(target);
    },
  };
};

function _fail(set: SetOwn<VideoService>, get: () => AppServices) {
  const { room, reportVideo } = get();
  if (!room?.round) return;
  set({ picture: Picture.Failed });
  void reportVideo(room.round.id, VideoStatus.Failed);
}

function _poll(
  set: SetOwn<VideoService>,
  get: () => AppServices,
  session: VideoSession,
) {
  const { room, picture, volume, reportVideo } = get();
  const { player, safeTitle } = session;
  const round = room?.round;
  if (!round) return;
  const playback = player?.readPlayback();
  const hasGivenUp = picture === Picture.Failed;
  if (hasGivenUp && playback !== Playback.Playing) return;
  if (player && _isSkipping(session, player, playback)) return;
  if (!player || playback !== Playback.Playing) {
    _coverAgain(set, get, session);
    if (player) _resume(set, session, playback, round.startSeconds);
    _waitLonger(set, get, session);
    return;
  }
  const { watched } = session;
  session.resumingMs = 0;
  player.rename(safeTitle);
  if (picture !== Picture.Playing) set({ picture: Picture.Starting });
  watched.playedMs += PollMs;
  watched.waitedMs = 0;
  if (player.readSeconds() >= round.endSeconds) {
    player.seek(round.startSeconds);
  }
  if (watched.isSoundDue && _canBeHeard(get, session)) {
    watched.isSoundDue = false;
    player.unmute(volume);
  }
  if (watched.playedMs >= TitleMs && picture !== Picture.Playing) {
    set({ picture: Picture.Playing });
    void reportVideo(round.id, VideoStatus.Playing);
  }
}

function _isSkipping(
  session: VideoSession,
  player: VideoPlayer,
  playback?: Playback,
) {
  const { skip } = session;
  if (!skip) return false;
  skip.leftMs -= PollMs;
  const hasArrived =
    playback === Playback.Playing &&
    Math.abs(player.readSeconds() - skip.target) < ArrivalSeconds;
  if (hasArrived || skip.leftMs < 0) session.skip = undefined;
  return session.skip !== undefined && playback === Playback.Waiting;
}

function _coverAgain(
  set: SetOwn<VideoService>,
  get: () => AppServices,
  session: VideoSession,
) {
  const { picture } = get();
  if (picture !== Picture.Playing) return;
  session.watched = {
    ...session.watched,
    playedMs: TitleMs - 1_000,
    waitedMs: 0,
  };
  set({ picture: Picture.Starting });
}

function _resume(
  set: SetOwn<VideoService>,
  session: VideoSession,
  playback: Playback | undefined,
  startSeconds: number,
) {
  const { player } = session;
  if (playback === Playback.Ended) player?.seek(startSeconds);
  if (!player || playback !== Playback.Paused) return;
  session.resumingMs -= PollMs;
  const isPausedForSound = session.resumingMs < 0 && !player.readMuted();
  if (isPausedForSound) {
    player.mute();
    set({ isSoundRefused: true });
  }
  player.play();
}

function _waitLonger(
  set: SetOwn<VideoService>,
  get: () => AppServices,
  session: VideoSession,
) {
  const { picture } = get();
  const { watched } = session;
  watched.waitedMs += PollMs;
  if (watched.waitedMs >= FailedMs) _fail(set, get);
  else if (watched.waitedMs >= BlockedMs && picture !== Picture.Blocked) {
    set({ picture: Picture.Blocked });
  }
}

function _canUse(get: () => AppServices, control: VideoControl) {
  const { picture, room } = get();
  const isAllowed = room?.options.controls.includes(control);
  return isAllowed && picture === Picture.Playing;
}

function _hear(
  set: SetOwn<VideoService>,
  get: () => AppServices,
  session: VideoSession,
  sound: Partial<Sound>,
) {
  const { saveSound } = get();
  set({ isSoundRefused: false });
  saveSound(sound);
  _applySound(get, session);
}

function _applySound(get: () => AppServices, session: VideoSession) {
  const { player, watched } = session;
  const { volume } = get();
  const canUnmute = _canBeHeard(get, session);
  const heard = readHeardVolume(get());
  const isSilent = heard === 0;
  if (isSilent) player?.mute();
  else if (player && canUnmute) {
    player.unmute(volume);
    _playAgain(get, session, player);
  }
  watched.isSoundDue = !isSilent && !canUnmute;
  const gameSoundGateway = container.get("IGameSoundGateway");
  gameSoundGateway.setVolume(heard);
}

function _playAgain(
  get: () => AppServices,
  session: VideoSession,
  player: VideoPlayer,
) {
  const { room } = get();
  if (!room?.round || player.readPlayback() !== Playback.Paused) return;
  session.resumingMs = ResumeMs;
  player.play();
}

function _canBeHeard(get: () => AppServices, { watched }: VideoSession) {
  return watched.playedMs >= TitleMs / 2 && !_isOpening(get());
}

function _isOpening({ openingEndsAt }: AppServices) {
  return Date.now() < openingEndsAt;
}
