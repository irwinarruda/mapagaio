import { afterEach, describe, expect, test } from "vitest";
import { findDemoRoom, mockDb, resetMockDb } from "~/client/mock/db";
import { DemoRooms } from "~/client/mock/demoRooms";
import { me } from "~/client/mock/friends";
import { Scenes } from "~/client/mock/scenes";
import { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { viewRoom } from "~/modules/rooms/contracts/http/room-view";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";

afterEach(resetMockDb);

describe("demo data", () => {
  test("shows only places the catalogue has proved", () => {
    const catalogue = new VideoRepository().listVideos();
    for (const video of mockDb.videos) expect(catalogue).toContainEqual(video);
  });

  test("parses through the same contract the stream answers with", () => {
    for (const code of Object.keys(DemoRooms)) {
      const { room } = findDemoRoom(code);
      expect(() => RoomDTO.parse(viewRoom(room, me.id, 0)), code).not.toThrow();
    }
  });

  test("every demo room has a scene", () => {
    const paths = Object.values(Scenes).map(({ path }) => path);
    const missing = Object.keys(DemoRooms).filter(
      (code) => !paths.includes(`/r/${code}`),
    );
    expect(missing).toEqual([]);
  });
});
