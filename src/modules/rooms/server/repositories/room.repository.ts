import type { Room } from "~/modules/rooms/domain/room";

export class RoomRepository {
  private readonly rooms = new Map<string, Room>();

  findRoom(code: string) {
    return this.rooms.get(code);
  }

  countRooms() {
    return this.rooms.size;
  }

  listRooms() {
    return [...this.rooms.values()];
  }

  saveRoom(room: Room) {
    this.rooms.set(room.code, room);
  }

  deleteRoom(code: string) {
    this.rooms.delete(code);
  }
}
