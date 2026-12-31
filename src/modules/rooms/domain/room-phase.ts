export const RoomPhase = {
  Lobby: "lobby",
  Loading: "loading",
  Guessing: "guessing",
  Reveal: "reveal",
  Finished: "finished",
} as const;
export type RoomPhase = ValueOf<typeof RoomPhase>;

export const VideoStatus = { Playing: "playing", Failed: "failed" } as const;
export type VideoStatus = ValueOf<typeof VideoStatus>;

export const MessageKind = {
  Text: "text",
  Joined: "joined",
  Left: "left",
  Host: "host",
} as const;
export type MessageKind = ValueOf<typeof MessageKind>;
