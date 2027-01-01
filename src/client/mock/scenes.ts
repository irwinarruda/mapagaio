export type Scene = {
  path: string;
  waitFor: string;
  hasVideo?: boolean;
  hasMap?: boolean;
};

export const Scenes = {
  home: { path: "/", waitFor: "Where in the world is this?", hasMap: true },
  "home-guide": {
    path: "/en#how-it-works",
    waitFor: "Guess the city or the country from a real video",
  },
  terms: { path: "/terms", waitFor: "Terms of use" },
  privacy: { path: "/privacy", waitFor: "Privacy" },
  "lobby-host": { path: "/r/LOBBY", waitFor: "Start match" },
  "lobby-guest": { path: "/r/GUEST", waitFor: "Waiting for Tom to start" },
  "lobby-no-chat": { path: "/r/QUIET", waitFor: "Player limit" },
  "lobby-full": { path: "/r/CROWD", waitFor: "50 online" },
  invitation: { path: "/r/JOINS", waitFor: "You're invited" },
  "invitation-public": { path: "/r/PARTY", waitFor: "You're invited" },
  "invitation-password": { path: "/r/LOCKS", waitFor: "Room password" },
  "invitation-full": { path: "/r/TAKEN", waitFor: "You're invited" },
  "invitation-back": { path: "/r/BACKS", waitFor: "Take your place back" },
  "room-gone": { path: "/r/ZZZZZ", waitFor: "This room is gone" },
  "round-loading": { path: "/r/OPENS", waitFor: "Finding a street…" },
  round: { path: "/r/ROUND", waitFor: "Make a guess", hasVideo: true },
  "round-hardcore": {
    path: "/r/TOUGH",
    waitFor: "Make a guess",
    hasVideo: true,
  },
  "round-confirmed": {
    path: "/r/WAITS",
    waitFor: "Guess confirmed",
    hasVideo: true,
  },
  "round-solo": { path: "/r/ALONE", waitFor: "Make a guess", hasVideo: true },
  reveal: { path: "/r/PLACE", waitFor: "The real place" },
  "reveal-speed": { path: "/r/QUICK", waitFor: "for speed" },
  final: { path: "/r/FINAL", waitFor: "Final ranking" },
  "final-crowd": { path: "/r/ARENA", waitFor: "Your place" },
  "final-tie": { path: "/r/TWINS", waitFor: "tie!" },
  "final-solo": { path: "/r/SCORE", waitFor: "Your match" },
  "video-blocked": { path: "/r/BLOCK", waitFor: "Play the video" },
  "video-failed": { path: "/r/FAILS", waitFor: "The video won't play here" },
  offline: { path: "/r/DROPS", waitFor: "Reconnecting…", hasVideo: true },
} satisfies Record<string, Scene>;
