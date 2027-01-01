import type * as GameSounds from "~/modules/rooms/client/app/utils/gameSounds";
import { Taps } from "~/modules/rooms/client/app/utils/taps";
import type { IGameSoundGateway } from "./IGameSoundGateway";

const VolumeSlideSeconds = 0.01;
const FadeMs = 100;
const PatienceMs = 1_000;

export class BrowserGameSoundGateway implements IGameSoundGateway {
  private sounds?: typeof GameSounds;
  private loading?: Promise<void>;
  private audio?: AudioContext;
  private waking?: Promise<void>;
  private speaker?: GainNode;

  async load() {
    if (this.sounds) return;
    this.loading ??= this.fetchSounds();
    await this.loading;
  }

  unlockOnTap() {
    const listening = new AbortController();
    const { signal } = listening;
    for (const tap of Taps) {
      document.addEventListener(tap, () => this.unlock(), {
        capture: true,
        signal,
      });
    }
    return () => listening.abort();
  }

  setVolume(volume: number) {
    this.slideTo(volume / 100);
  }

  playStartChime(volume: number) {
    return this.playOpening(volume, ({ StartChime }) => StartChime);
  }

  playCountdown(volume: number) {
    return this.playOpening(volume, ({ Countdown }) => Countdown);
  }

  playClockTick(volume: number, secondsLeft: number) {
    const { audio, sounds } = this;
    if (!sounds) void this.load();
    if (!sounds || audio?.state !== "running") return;
    const speaker = this.openSpeaker(audio, volume);
    const { ClockTick, openCue } = sounds;
    ClockTick.play(openCue(audio, speaker, ClockTick.volume), secondsLeft);
  }

  silence() {
    const { audio, speaker } = this;
    if (!speaker) return;
    this.slideTo(0);
    this.speaker = undefined;
    const fadeMs = audio?.state === "running" ? FadeMs : 0;
    setTimeout(() => speaker.disconnect(), fadeMs);
  }

  private async playOpening(
    volume: number,
    choose: (sounds: typeof GameSounds) => GameSounds.Opening,
  ) {
    const { audio } = this;
    if (!audio) return 0;
    const speaker = this.openSpeaker(audio, volume);
    await Promise.race([
      Promise.all([this.load(), this.waking]),
      new Promise((resolve) => setTimeout(resolve, PatienceMs)),
    ]);
    const { sounds } = this;
    const isStale = speaker !== this.speaker;
    if (!sounds || isStale || audio.state !== "running") return 0;
    const opening = choose(sounds);
    opening.play(sounds.openCue(audio, speaker, opening.volume));
    return opening.seconds * 1000;
  }

  private async fetchSounds() {
    try {
      this.sounds = await import("~/modules/rooms/client/app/utils/gameSounds");
    } catch {
    } finally {
      this.loading = undefined;
    }
  }

  private unlock() {
    try {
      this.audio ??= this.openAudio();
      if (this.audio.state === "running") return;
      this.waking = this.audio.resume().catch(() => {});
    } catch {}
  }

  private openAudio() {
    const audio = new AudioContext();
    audio.onstatechange = () => {
      if (audio.state !== "running") this.silence();
    };
    return audio;
  }

  private openSpeaker(audio: AudioContext, volume: number) {
    this.setVolume(volume);
    if (this.speaker) return this.speaker;
    const speaker = audio.createGain();
    speaker.gain.value = volume / 100;
    speaker.connect(audio.destination);
    this.speaker = speaker;
    return speaker;
  }

  private slideTo(gain: number) {
    const { audio, speaker } = this;
    if (!audio) return;
    speaker?.gain.setTargetAtTime(gain, audio.currentTime, VolumeSlideSeconds);
  }
}
