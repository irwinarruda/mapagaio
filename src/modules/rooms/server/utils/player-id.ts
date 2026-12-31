import { createHash } from "node:crypto";

export function toPlayerId(session: string, code: string) {
  return createHash("sha256")
    .update(`${session}:${code}`)
    .digest("base64url")
    .slice(0, 16);
}
