export const Picture = {
  Starting: "starting",
  Playing: "playing",
  Blocked: "blocked",
  Failed: "failed",
} as const;
export type Picture = ValueOf<typeof Picture>;
