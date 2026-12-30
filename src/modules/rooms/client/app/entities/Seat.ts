export const Seat = {
  Unknown: "unknown",
  Outside: "outside",
  Inside: "inside",
  Missing: "missing",
} as const;
export type Seat = ValueOf<typeof Seat>;
