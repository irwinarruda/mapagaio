import {
  type IVideoPlayerGateway,
  Playback,
  type VideoClip,
  type VideoPlayer,
} from "./IVideoPlayerGateway";

type YouTubePlayer = {
  loadVideoById(video: { videoId: string; startSeconds: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, isSeekAhead: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  getIframe(): HTMLIFrameElement;
  setPlaybackRate(speed: number): void;
  mute(): void;
  unMute(): void;
  setVolume(volume: number): void;
  isMuted(): boolean;
  destroy(): void;
};

type YouTubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      width: string;
      height: string;
      videoId: string;
      playerVars: Record<string, string | number>;
      events: { onReady(): void; onError(): void };
    },
  ) => YouTubePlayer;
};

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?(): void;
  }
}

const Playbacks = new Map<number, Playback>([
  [0, Playback.Ended],
  [1, Playback.Playing],
  [2, Playback.Paused],
]);

let api: Promise<YouTubeApi> | undefined;

async function loadApi() {
  if (window.YT?.Player) return window.YT;
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = undefined;
      reject(new Error("YouTube did not load."));
    };
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT) resolve(window.YT);
    };
    document.head.append(script);
  });
  return api;
}

export class YouTubeVideoPlayerGateway implements IVideoPlayerGateway {
  async open(host: HTMLElement, clip: VideoClip, onFailed: () => void) {
    const element = document.createElement("div");
    host.replaceChildren(element);
    const { Player } = await loadApi();
    return new Promise<VideoPlayer>((resolve) => {
      const player = new Player(element, {
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        videoId: clip.youtubeId,
        playerVars: {
          start: clip.startSeconds,
          autoplay: 1,
          mute: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          cc_load_policy: 0,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady() {
            player.getIframe().tabIndex = -1;
            resolve(toVideoPlayer(player));
          },
          onError: onFailed,
        },
      });
    });
  }
}

function toVideoPlayer(player: YouTubePlayer): VideoPlayer {
  return {
    load({ youtubeId, startSeconds }) {
      player.loadVideoById({ videoId: youtubeId, startSeconds });
    },
    play() {
      player.playVideo();
    },
    pause() {
      player.pauseVideo();
    },
    seek(seconds) {
      player.seekTo(seconds, true);
    },
    setSpeed(speed) {
      player.setPlaybackRate(speed);
    },
    mute() {
      player.mute();
    },
    unmute(volume) {
      player.setVolume(volume);
      player.unMute();
    },
    rename(title) {
      player.getIframe().title = title;
    },
    close() {
      player.destroy();
    },
    readPlayback() {
      return Playbacks.get(player.getPlayerState()) ?? Playback.Waiting;
    },
    readSeconds() {
      return player.getCurrentTime();
    },
    readMuted() {
      return player.isMuted();
    },
  };
}
