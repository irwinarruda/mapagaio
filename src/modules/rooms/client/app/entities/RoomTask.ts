export const RoomTask = {
  Create: "create",
  PlaySolo: "play-solo",
  Join: "join",
  JoinListed: "join-listed",
  GiveUpSeat: "give-up-seat",
} as const;
export type RoomTask = ValueOf<typeof RoomTask>;
