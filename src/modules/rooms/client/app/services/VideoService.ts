import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";
import { Picture } from "~/modules/rooms/client/app/entities/Picture";
import type { Sound } from "~/modules/rooms/client/app/gateways/IPlayerGateway";
import {
  Playback,
  type VideoPlayer,
} from "~/modules/rooms/client/app/gateways/IVideoPlayerGateway";
import { VideoControl } from "~/modules/rooms/domain/match-options";
import { VideoStatus } from "~/modules/rooms/domain/room-phase";

export interface VideoService {
  picture: Picture;
  isSoundRefused: boolean;
  speed: number;
  showVideo: (host: HTMLElement, title: string) => Promise<void>;
  playVideo: () => void;
  closeVideo: () => void;
  toggleSound: () => void;
  changeVolume: (volume: number) => void;
  changeSpeed: () => void;
  skipVideo: (seconds: number) => void;
}

export const skipSeconds = 5;
const speeds: readonly number[] = [1, 1.5, 2, 0.5];
const volumeAfterSilence = 20;
const pollMs = 250;
const skipGraceMs = 2_000;
const arrivalSeconds = 2;
const titleMs = 3_000;
const blockedMs = 6_000;
const failedMs = 14_000;

export const createVideoService: ServiceCreator<VideoService> = (set, get) => {
  let player: VideoPlayer | undefined;
  let openings = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let safeTitle = "";
  let watched = { playedMs: 0, waitedMs: 0, isSoundDue: false };
  let skip: { target: number; leftMs: number } | undefined;

  function fail() {
    const { room, reportVideo } = get();
    if (!room?.round) return;
    set({ picture: Picture.Failed });
    void reportVideo(room.round.id, VideoStatus.Failed);
  }

  function poll() {
    const round = get().room?.round;
    if (!round) return;
    const playback = player?.readPlayback();
    const hasGivenUp = get().picture === Picture.Failed;
    if (hasGivenUp && playback !== Playback.Playing) return;
    if (player && isSkipping(player, playback)) return;
    if (!player || playback !== Playback.Playing) {
      coverAgain();
      if (player) resume(player, playback, round.startSeconds);
      waitLonger();
      return;
    }
    player.rename(safeTitle);
    if (get().picture !== Picture.Playing) set({ picture: Picture.Starting });
    watched.playedMs += pollMs;
    watched.waitedMs = 0;
    if (player.readSeconds() >= round.endSeconds) {
      player.seek(round.startSeconds);
    }
    if (watched.isSoundDue && watched.playedMs >= titleMs / 2) {
      watched.isSoundDue = false;
      player.unmute(get().volume);
    }
    if (watched.playedMs >= titleMs && get().picture !== Picture.Playing) {
      set({ picture: Picture.Playing });
      void get().reportVideo(round.id, VideoStatus.Playing);
    }
  }

  function isSkipping(video: VideoPlayer, playback: Playback | undefined) {
    if (!skip) return false;
    skip.leftMs -= pollMs;
    const hasArrived =
      playback === Playback.Playing &&
      Math.abs(video.readSeconds() - skip.target) < arrivalSeconds;
    if (hasArrived || skip.leftMs < 0) skip = undefined;
    return skip !== undefined && playback === Playback.Waiting;
  }

  function coverAgain() {
    if (get().picture !== Picture.Playing) return;
    watched = { ...watched, playedMs: titleMs - 1_000, waitedMs: 0 };
    set({ picture: Picture.Starting });
  }

  function resume(
    video: VideoPlayer,
    playback: Playback | undefined,
    startSeconds: number,
  ) {
    if (playback === Playback.Ended) video.seek(startSeconds);
    if (playback !== Playback.Paused) return;
    const isPausedForSound = !video.readMuted();
    if (isPausedForSound) {
      video.mute();
      set({ isSoundRefused: true });
    }
    video.play();
  }

  function waitLonger() {
    watched.waitedMs += pollMs;
    if (watched.waitedMs >= failedMs) fail();
    else if (
      watched.waitedMs >= blockedMs &&
      get().picture !== Picture.Blocked
    ) {
      set({ picture: Picture.Blocked });
    }
  }

  function canUse(control: VideoControl) {
    const { picture, room } = get();
    const isAllowed = room?.options.controls.includes(control);
    return isAllowed && picture === Picture.Playing;
  }

  function hear(sound: Sound) {
    set({ isSoundRefused: false });
    get().saveSound(sound);
    applySound();
  }

  function applySound() {
    const canUnmute = watched.playedMs >= titleMs;
    const isSilent = isVideoSilent(get());
    if (isSilent) player?.mute();
    else if (canUnmute) player?.unmute(get().volume);
    watched.isSoundDue = !isSilent && !canUnmute;
  }

  return {
    picture: Picture.Starting,
    isSoundRefused: false,
    speed: 1,

    async showVideo(host, title) {
      const round = get().room?.round;
      if (!round) {
        player?.pause();
        return;
      }
      safeTitle = title;
      timer ??= setInterval(poll, pollMs);
      watched = {
        playedMs: 0,
        waitedMs: 0,
        isSoundDue: !isVideoSilent(get()),
      };
      skip = undefined;
      set({ picture: Picture.Starting, speed: 1 });
      if (player) {
        player.load(round);
        player.setSpeed(1);
        return;
      }
      openings += 1;
      const opening = openings;
      try {
        const opened = await container
          .get("IVideoPlayerGateway")
          .open(host, round, () => {
            if (opening === openings) fail();
          });
        if (opening !== openings) {
          opened.close();
          return;
        }
        player = opened;
        player.rename(title);
        if (!get().room?.round) player.pause();
      } catch {
        if (opening === openings) fail();
      }
    },

    playVideo: () => player?.play(),

    closeVideo() {
      openings += 1;
      clearInterval(timer);
      timer = undefined;
      player?.close();
      player = undefined;
      set({ picture: Picture.Starting, isSoundRefused: false });
    },

    toggleSound() {
      hear({ isMuted: !isVideoSilent(get()), volume: get().volume });
    },

    changeVolume(volume) {
      const isMuted = volume === 0;
      const kept = Math.max(get().volume, volumeAfterSilence);
      hear({ isMuted, volume: isMuted ? kept : volume });
    },

    changeSpeed() {
      if (!canUse(VideoControl.Speed)) return;
      const next = speeds.indexOf(get().speed) + 1;
      const speed = speeds[next % speeds.length] ?? 1;
      player?.setSpeed(speed);
      set({ speed });
    },

    skipVideo(seconds) {
      const round = get().room?.round;
      if (!player || !round || !canUse(VideoControl.Skip)) return;
      const from = skip?.target ?? player.readSeconds();
      const target = Math.min(
        round.endSeconds,
        Math.max(round.startSeconds, from + seconds),
      );
      skip = { target, leftMs: skipGraceMs };
      player.seek(target);
    },
  };
};

type HeardSound = Sound & Pick<VideoService, "isSoundRefused">;

function isVideoSilent({ isMuted, isSoundRefused }: HeardSound) {
  return isMuted || isSoundRefused;
}

export function readHeardVolume(sound: HeardSound) {
  return isVideoSilent(sound) ? 0 : sound.volume;
}
