export interface BehaviorGuard {
  protects: string;
  invariant: string;
  file: string;
  tests: string[];
}

export const BehaviorGuards = {
  "no-spoilers": {
    protects: "The game itself",
    invariant: "A place or a guess never reaches a browser before the reveal",
    file: "tests/server/rooms/room.service.test.ts",
    tests: ["nothing sent before the reveal says where the video is"],
  },
  "balanced-draw": {
    protects: "Places from the whole world, not only where videos abound",
    invariant: "Continents share the rounds, and no video repeats in a match",
    file: "tests/domain/videos/draw-video.test.ts",
    tests: [
      "shows every continent once in a six-round world match",
      "gives each continent the same share, however many videos it has",
      "never repeats a video or a country while there are others",
    ],
  },
  "broken-video": {
    protects: "A round when YouTube refuses a video",
    invariant: "A video that fails is replaced and the round goes on",
    file: "tests/domain/rooms/room.test.ts",
    tests: [
      "is replaced without costing the round",
      "for one of many stays, because the others are watching it",
      "is given up on after three replacements",
    ],
  },
  "comings-and-goings": {
    protects: "A match with a bad connection in it",
    invariant:
      "Players come back to their points, and a room outlives its host",
    file: "tests/server/rooms/room.service.test.ts",
    tests: [
      "reloading in the middle of a round brings the pin back",
      "the match goes on after the host closes the browser",
      "a player with two tabs is online until both close",
      "another browser goes on with the points, and the first one loses the seat",
    ],
  },
  "one-source-of-truth": {
    protects: "The store and the server agreeing on the game",
    invariant: "The app plays a match, reloads and reconnects with no screen",
    file: "tests/integration/rooms/play-together.test.ts",
    tests: [
      "friends play a whole match, from a name to the ranking",
      "nothing the app is told before the reveal says where the video is",
      "a reload in the middle of a round finds the pin, the points and the seat",
      "a pin placed without a connection arrives when it is back",
    ],
  },
  "screens-alone": {
    protects: "Working on a screen, and testing it, without a server",
    invariant: "The mock serves every page and never builds the backend",
    file: "tests/client/shared/MockStart.test.ts",
    tests: [
      "answers every server route without building the backend",
      "serves every page route",
    ],
  },
} satisfies Record<string, BehaviorGuard>;
