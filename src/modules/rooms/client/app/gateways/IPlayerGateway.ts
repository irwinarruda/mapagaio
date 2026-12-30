import type { Profile } from "~/modules/rooms/domain/profile";

export interface Sound {
  isMuted: boolean;
  volume: number;
}

export interface SavedPlayer extends Sound {
  profile?: Profile;
  lastRoomCode?: string;
  soloBest: number;
}

export interface IPlayerGateway {
  load(): SavedPlayer;
  save(player: SavedPlayer): void;
}
