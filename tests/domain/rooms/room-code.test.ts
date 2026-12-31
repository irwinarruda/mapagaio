import { normalizeRoomCode } from "~/modules/rooms/domain/room-code";

test.each([
  ["abcde", "ABCDE"],
  [" ab-cde ", "ABCDE"],
  ["https://pino.test/r/ABCDE", "ABCDE"],
  ["https://pino.test/", ""],
])("reads the room code in %s", (typed, code) => {
  expect(normalizeRoomCode(typed)).toBe(code);
});
