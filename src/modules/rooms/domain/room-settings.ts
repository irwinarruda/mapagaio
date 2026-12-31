import { z } from "zod/mini";

export const PlayerLimits = [2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50] as const;
export const MaxPasswordLength = 30;

export const Password = z
  .string()
  .check(z.trim(), z.maxLength(MaxPasswordLength));

export const RoomSettings = z.object({
  maxPlayers: z.literal(PlayerLimits),
  isPublic: z.boolean(),
  hasChat: z.boolean(),
});
export type RoomSettings = z.infer<typeof RoomSettings>;

export const DefaultRoomSettings: RoomSettings = {
  maxPlayers: 50,
  isPublic: false,
  hasChat: true,
};

export const RoomSettingsChange = z.partial(
  z.extend(RoomSettings, { password: Password }),
);
export type RoomSettingsChange = z.infer<typeof RoomSettingsChange>;
