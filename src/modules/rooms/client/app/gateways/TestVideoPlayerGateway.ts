import { findTrouble } from "~/client/mock/db";
import { installTestYouTube } from "~/client/mock/installTestYouTube";
import { Trouble } from "~/client/mock/Trouble";
import {
  Playback,
  type VideoClip,
  type VideoPlayer,
} from "./IVideoPlayerGateway";
import { YouTubeVideoPlayerGateway } from "./YouTubeVideoPlayerGateway";

export class TestVideoPlayerGateway extends YouTubeVideoPlayerGateway {
  private readonly isYouTubeAbsent: boolean;

  constructor(isYouTubeAbsent: boolean) {
    super();
    this.isYouTubeAbsent = isYouTubeAbsent;
  }

  override async open(
    host: HTMLElement,
    clip: VideoClip,
    onFailed: () => void,
  ) {
    if (this.isYouTubeAbsent) installTestYouTube();
    const trouble = findTrouble();
    if (trouble === Trouble.VideoFails) throw new Error("This demo fails.");
    const player = await super.open(host, clip, onFailed);
    return trouble === Trouble.VideoBlocked ? holdBack(player) : player;
  }
}

function holdBack(player: VideoPlayer): VideoPlayer {
  let isHeld = true;
  return {
    ...player,
    play() {
      isHeld = false;
      player.play();
    },
    readPlayback() {
      return isHeld ? Playback.Waiting : player.readPlayback();
    },
  };
}
