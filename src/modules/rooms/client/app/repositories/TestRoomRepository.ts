import {
  closeDemoRoom,
  findDemoRoom,
  listOpenRooms,
  openNewRoom,
} from "~/client/mock/db";
import { createFriends, Me } from "~/client/mock/friends";
import type {
  CreateRoomRequestDTO,
  JoinRoomRequestDTO,
  PlaceGuessRequestDTO,
  ReportVideoRequestDTO,
} from "~/modules/rooms/contracts/http/room";
import {
  listRoom,
  previewRoom,
} from "~/modules/rooms/contracts/http/room-view";
import type { MatchOptions } from "~/modules/rooms/domain/match-options";
import type { RoomPhase } from "~/modules/rooms/domain/room-phase";
import type { RoomSettingsChange } from "~/modules/rooms/domain/room-settings";
import type { IRoomRepository } from "./IRoomRepository";

const ExpectedFriends = 3;

export class TestRoomRepository implements IRoomRepository {
  async createRoom({ profile, isSolo }: CreateRoomRequestDTO) {
    const demo = openNewRoom(isSolo);
    demo.sit({ ...profile, id: Me.id });
    if (!isSolo) demo.expect(createFriends(ExpectedFriends));
    return { code: demo.room.code };
  }

  async previewRoom(code: string) {
    return previewRoom(findDemoRoom(code).room, Me.id);
  }

  async listRooms() {
    return { rooms: listOpenRooms().map(({ room }) => listRoom(room)) };
  }

  async joinRoom(code: string, { profile, password }: JoinRoomRequestDTO) {
    findDemoRoom(code).act((room, _id, now) =>
      room.join(Me.id, profile, now, password),
    );
  }

  async leaveRoom(code: string) {
    findDemoRoom(code).act((room, id, now) => room.leave(id, now));
  }

  async giveUpSeat(code: string) {
    const demo = findDemoRoom(code);
    demo.act((room, id, now) => room.giveUpSeat(id, now));
    if (demo.room.isVacant) closeDemoRoom(code);
  }

  async setOptions(code: string, options: MatchOptions) {
    findDemoRoom(code).act((room, id) => room.setOptions(id, options));
  }

  async setSettings(code: string, change: RoomSettingsChange) {
    findDemoRoom(code).act((room, id) => room.setSettings(id, change));
  }

  async sendMessage(code: string, text: string) {
    const demo = findDemoRoom(code);
    demo.act((room, id, now) => room.say(id, text, now));
    demo.reply();
  }

  async startMatch(code: string) {
    findDemoRoom(code).start();
  }

  async advance(code: string, phase: RoomPhase) {
    findDemoRoom(code).act((room, id, now) => room.advance(id, phase, now));
  }

  async placeGuess(code: string, { roundId, ...pin }: PlaceGuessRequestDTO) {
    findDemoRoom(code).act((room, id, now) =>
      room.placeGuess(id, roundId, pin, now),
    );
  }

  async reportVideo(code: string, { roundId, status }: ReportVideoRequestDTO) {
    findDemoRoom(code).act((room, id, now) =>
      room.reportVideo(id, roundId, status, now),
    );
  }
}
