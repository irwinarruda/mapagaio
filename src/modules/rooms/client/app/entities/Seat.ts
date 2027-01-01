export const Seat = {
  Unknown: "unknown",
  Asking: "asking",
  Outside: "outside",
  Inside: "inside",
  Missing: "missing",
} as const;
export type Seat = ValueOf<typeof Seat>;
