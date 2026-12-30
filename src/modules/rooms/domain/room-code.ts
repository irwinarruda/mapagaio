import type { Random } from "~/modules/videos/domain/draw-video";

const alphabet = "BCDFGHJKMPQRTVWXZ2346789";
const codeLength = 5;

export const roomCodePattern = /^[A-Z0-9]{5}$/;

export function createRoomCode(random: Random) {
  return Array.from(
    { length: codeLength },
    () => alphabet[Math.floor(random() * alphabet.length)],
  ).join("");
}

export function normalizeRoomCode(typed: string) {
  const [code = ""] = typed.trim().split("/").slice(-1);
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
