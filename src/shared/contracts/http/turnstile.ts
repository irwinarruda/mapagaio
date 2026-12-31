import { z } from "zod/mini";

export const TurnstileAction = {
  CreateRoom: "create-room",
  JoinRoom: "join-room",
} as const;
export type TurnstileAction = ValueOf<typeof TurnstileAction>;

export const TurnstileToken = z
  .string()
  .check(z.trim(), z.minLength(1), z.maxLength(2048));
