import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import type { Profile } from "~/modules/rooms/domain/profile";

export function findMe({ players, meId }: RoomDTO) {
  return players.find(({ id }) => id === meId);
}

export function findHost({ players, hostId }: RoomDTO) {
  return players.find(({ id }) => id === hostId);
}

export function isHost({ hostId, meId }: RoomDTO) {
  return hostId === meId;
}

export function labelPlayer({ name, emoji }: Profile) {
  return `${emoji} ${name}`;
}
