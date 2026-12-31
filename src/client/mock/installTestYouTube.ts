export function installTestYouTube() {
  if ("YT" in window) return;

  type Options = {
    videoId: string;
    playerVars: { start: number };
    events: { onReady: () => void };
  };

  class Player {
    private readonly frame = document.createElement("iframe");
    private videoId = "";
    private seconds = 0;
    private speed = 1;
    private isPlaying = true;
    private isSilent = true;
    private volume = 100;
    private readonly timer = setInterval(() => this.run(), 100);

    constructor(
      element: HTMLElement,
      { videoId, playerVars, events }: Options,
    ) {
      element.replaceWith(this.frame);
      this.loadVideoById({ videoId, startSeconds: playerVars.start });
      setTimeout(events.onReady);
    }

    loadVideoById(video: { videoId: string; startSeconds: number }) {
      this.videoId = video.videoId;
      this.seconds = video.startSeconds;
      this.isPlaying = true;
    }

    playVideo() {
      this.isPlaying = true;
    }

    pauseVideo() {
      this.isPlaying = false;
    }

    seekTo(seconds: number) {
      this.seconds = seconds;
    }

    setPlaybackRate(speed: number) {
      this.speed = speed;
    }

    mute() {
      this.isSilent = true;
    }

    unMute() {
      this.isSilent = false;
      const { userActivation } = navigator as Partial<Navigator>;
      if (userActivation?.hasBeenActive === false) this.pauseVideo();
    }

    setVolume(volume: number) {
      this.volume = volume;
    }

    isMuted() {
      return this.isSilent;
    }

    getCurrentTime() {
      return this.seconds;
    }

    getPlayerState() {
      return this.isPlaying ? 1 : 2;
    }

    getIframe() {
      return this.frame;
    }

    destroy() {
      clearInterval(this.timer);
      this.frame.remove();
    }

    private run() {
      if (this.isPlaying) this.seconds += this.speed / 10;
      const page = this.frame.contentDocument;
      if (!page?.body) return;
      page.body.style.cssText =
        "margin:0;display:grid;place-content:center;height:100vh;background:#455;color:#fff;font:20px monospace";
      page.body.textContent = `YouTube ${this.videoId} at ${this.seconds.toFixed(0)}s, ${this.speed}x, ${this.isSilent ? "muted" : `volume ${this.volume}`}`;
    }
  }

  Object.assign(window, { YT: { Player } });
}
