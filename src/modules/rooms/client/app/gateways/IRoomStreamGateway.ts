import type { RoomDTO } from "~/modules/rooms/contracts/http/room";

export type RoomStreamHandlers = {
  onRoom(room: RoomDTO): void;
  onInterrupted(): void;
  onRefused(): void;
  onWake(): void;
};

export type IRoomStreamGateway = {
  open(code: string, handlers: RoomStreamHandlers): () => void;
};
