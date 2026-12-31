export const Trouble = {
  Offline: "offline",
  VideoBlocked: "video-blocked",
  VideoFails: "video-fails",
} as const;
export type Trouble = ValueOf<typeof Trouble>;
