import type { Sound } from "~/modules/rooms/client/app/gateways/IPlayerGateway";

type HeardSound = Pick<Sound, "isMuted" | "volume"> & {
  isSoundRefused: boolean;
};

export function readHeardVolume(sound: HeardSound) {
  return sound.isMuted || sound.isSoundRefused ? 0 : sound.volume;
}
