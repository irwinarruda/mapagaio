export const Playback = {
  Waiting: "waiting",
  Playing: "playing",
  Paused: "paused",
  Ended: "ended",
} as const;
export type Playback = ValueOf<typeof Playback>;

export interface VideoClip {
  youtubeId: string;
  startSeconds: number;
}

export interface VideoPlayer {
  load(clip: VideoClip): void;
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  setSpeed(speed: number): void;
  mute(): void;
  unmute(volume: number): void;
  rename(title: string): void;
  close(): void;
  readPlayback(): Playback;
  readSeconds(): number;
  readMuted(): boolean;
}

export interface IVideoPlayerGateway {
  open(
    host: HTMLElement,
    clip: VideoClip,
    onFailed: () => void,
  ): Promise<VideoPlayer>;
}
