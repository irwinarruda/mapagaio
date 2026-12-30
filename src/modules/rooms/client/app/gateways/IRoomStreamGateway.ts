import type { RoomDTO } from "~/modules/rooms/contracts/http/room";

export interface RoomStreamHandlers {
  onRoom: (room: RoomDTO) => void;
  onInterrupted: () => void;
  onRefused: () => void;
  onWake: () => void;
}

export interface IRoomStreamGateway {
  open(code: string, handlers: RoomStreamHandlers): () => void;
}
