import type { Sound } from "~/modules/rooms/client/app/gateways/IPlayerGateway";

type HeardSound = Sound & { isSoundRefused: boolean };

export function readHeardVolume(sound: HeardSound) {
  return sound.isMuted || sound.isSoundRefused ? 0 : sound.volume;
}
