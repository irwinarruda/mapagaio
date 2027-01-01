export type IGameSoundGateway = {
  load(): Promise<void>;
  unlockOnTap(): () => void;
  setVolume(volume: number): void;
  playStartChime(volume: number): Promise<number>;
  playCountdown(volume: number): Promise<number>;
  playClockTick(volume: number, secondsLeft: number): void;
  silence(): void;
};
