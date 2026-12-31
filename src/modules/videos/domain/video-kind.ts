export const Movement = {
  Walking: "walking",
  Driving: "driving",
  Drone: "drone",
} as const;
export type Movement = ValueOf<typeof Movement>;

export const Light = { Day: "day", Night: "night" } as const;
export type Light = ValueOf<typeof Light>;
