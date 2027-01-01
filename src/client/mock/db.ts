import { z } from "zod/mini";
import { ApiError } from "~/client/shared/error/ApiError";
import { createRoomCode } from "~/modules/rooms/domain/room-code";
import { Video } from "~/modules/videos/domain/video";
import { DemoRoom } from "./DemoRoom";
import { createDemoRoom, type DemoRoomCode, DemoRooms } from "./demoRooms";
import videos from "./videos.json";

export type MockDb = {
  videos: readonly Video[];
  rooms: Map<string, DemoRoom>;
};

const OpenRoomCodes: readonly DemoRoomCode[] = ["PARTY", "LOCKS"];

export const mockDb: MockDb = createDemoData();

export function resetMockDb() {
  for (const room of mockDb.rooms.values()) room.stop();
  Object.assign(mockDb, createDemoData());
}

export function findDemoRoom(code: string): DemoRoom {
  const opened = mockDb.rooms.get(code);
  if (opened) return opened;
  if (!isDemoRoomCode(code)) throw new ApiError("room-not-found", 404);
  return keepRoom(createDemoRoom(code, mockDb.videos));
}

export function findTrouble() {
  return [...mockDb.rooms.values()].find(({ isWatched }) => isWatched)?.trouble;
}

export function listOpenRooms() {
  return OpenRoomCodes.map(findDemoRoom);
}

export function openNewRoom(isSolo: boolean) {
  const code = createRoomCode(Math.random);
  return keepRoom(new DemoRoom({ code, isSolo, videos: mockDb.videos }));
}

export function closeDemoRoom(code: string) {
  mockDb.rooms.get(code)?.stop();
  mockDb.rooms.delete(code);
}

function keepRoom(room: DemoRoom) {
  mockDb.rooms.set(room.room.code, room);
  return room;
}

function isDemoRoomCode(code: string): code is DemoRoomCode {
  return Object.hasOwn(DemoRooms, code);
}

function createDemoData(): MockDb {
  return { videos: z.array(Video).parse(videos), rooms: new Map() };
}
