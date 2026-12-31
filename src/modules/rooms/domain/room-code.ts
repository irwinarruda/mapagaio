import type { Random } from "~/modules/videos/domain/draw-video";

const Alphabet = "BCDFGHJKMPQRTVWXZ2346789";
const CodeLength = 5;

export const RoomCodePattern = /^[A-Z0-9]{5}$/;

export function createRoomCode(random: Random) {
  return Array.from(
    { length: CodeLength },
    () => Alphabet[Math.floor(random() * Alphabet.length)],
  ).join("");
}

export function normalizeRoomCode(typed: string) {
  const [code = ""] = typed.trim().split("/").slice(-1);
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
