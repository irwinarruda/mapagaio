import type { Profile } from "~/modules/rooms/domain/profile";

export type Sound = {
  isMuted: boolean;
  volume: number;
  hasSoundEffects: boolean;
};

export type SavedPlayer = Sound & {
  profile?: Profile;
  lastRoomCode?: string;
  soloBest: number;
};

export type IPlayerGateway = {
  load(): SavedPlayer;
  save(player: SavedPlayer): void;
};
