import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import type { Room } from "~/modules/rooms/domain/room";
import { VideoStatus } from "~/modules/rooms/domain/room-phase";
import {
  DefaultRoomSettings,
  type RoomSettingsChange,
} from "~/modules/rooms/domain/room-settings";
import type { Video } from "~/modules/videos/domain/video";
import { DemoRoom, missBy } from "./DemoRoom";
import { createFriends, Me } from "./friends";
import { Trouble } from "./Trouble";

type DemoRoomPlan = {
  friends?: number;
  isGuest?: boolean;
  isAway?: boolean;
  isOutside?: boolean;
  isStill?: boolean;
  isTimeless?: boolean;
  isHardcore?: boolean;
  hasSpeedBonus?: boolean;
  settings?: RoomSettingsChange;
  trouble?: Trouble;
  play?: (demo: DemoRoom) => void;
};

const Rounds = 3;
const { maxPlayers } = DefaultRoomSettings;

export const DemoRooms = {
  LOBBY: { friends: 3, play: chat },
  GUEST: { friends: 3, isGuest: true, play: chat },
  CROWD: { friends: maxPlayers - 1 },
  JOINS: { friends: 3, isOutside: true },
  TAKEN: { friends: maxPlayers, isOutside: true },
  PARTY: { friends: 4, isOutside: true, settings: { isPublic: true } },
  LOCKS: {
    friends: 2,
    isOutside: true,
    settings: { isPublic: true, maxPlayers: 8, password: "mapa" },
  },
  QUIET: { friends: 3, settings: { hasChat: false, maxPlayers: 6 } },
  BACKS: {
    friends: 3,
    isAway: true,
    play(demo) {
      watchRound(demo);
      guessAll(demo);
    },
  },
  OPENS: {
    friends: 3,
    isStill: true,
    trouble: Trouble.VideoBlocked,
    play: openRound,
  },
  ROUND: { friends: 3, play: watchRound },
  TOUGH: { friends: 3, isHardcore: true, play: watchRound },
  WAITS: {
    friends: 3,
    isStill: true,
    isTimeless: true,
    play(demo) {
      watchRound(demo);
      guess(demo, Me.id, 1);
      guess(demo, "friend-0", 2);
    },
  },
  PLACE: {
    friends: 3,
    play(demo) {
      watchRound(demo);
      guessAll(demo);
    },
  },
  QUICK: {
    friends: 3,
    hasSpeedBonus: true,
    play(demo) {
      watchRound(demo);
      guessAll(demo);
    },
  },
  FINAL: {
    friends: 3,
    play(demo) {
      playMatch(demo);
    },
  },
  ARENA: {
    friends: maxPlayers - 1,
    isGuest: true,
    play(demo) {
      playMatch(demo, (index) => (index === 4 ? 0 : 1 + (index % 22)));
    },
  },
  TWINS: {
    friends: 3,
    play(demo) {
      playMatch(demo, (index) => Math.floor(index / 2));
    },
  },
  ALONE: { play: watchRound },
  SCORE: {
    play(demo) {
      playMatch(demo);
    },
  },
  BLOCK: { friends: 3, trouble: Trouble.VideoBlocked, play: openRound },
  FAILS: { friends: 3, trouble: Trouble.VideoFails, play: openRound },
  DROPS: { friends: 3, trouble: Trouble.Offline, play: watchRound },
} satisfies Record<string, DemoRoomPlan>;
export type DemoRoomCode = keyof typeof DemoRooms;

export function createDemoRoom(code: DemoRoomCode, videos: readonly Video[]) {
  const plan: DemoRoomPlan = DemoRooms[code];
  const { friends = 0, isGuest, isOutside, isStill, trouble, play } = plan;
  const isSolo = friends === 0;
  const demo = new DemoRoom({ code, isSolo, isStill, trouble, videos });
  const seats = createFriends(friends);
  if (isOutside || isGuest) demo.seat(seats);
  if (!isOutside) demo.sit(Me);
  if (!isOutside && !isGuest) {
    demo.seat(seats);
    const seconds = plan.isTimeless ? 0 : DefaultMatchOptions.seconds;
    const controls = plan.isHardcore ? [] : DefaultMatchOptions.controls;
    const options = {
      ...DefaultMatchOptions,
      rounds: Rounds,
      seconds,
      controls,
      hasSpeedBonus: plan.hasSpeedBonus ?? false,
    } as const;
    demo.change((room) => room.setOptions(Me.id, options));
  }
  if (plan.settings) {
    demo.change((room) => room.setSettings(room.hostId, plan.settings ?? {}));
  }
  if (play) play(demo);
  if (plan.isAway) demo.change((room, now) => giveUpSeat(room, now));
  return demo;
}

function giveUpSeat(room: Room, now: number) {
  const otherBrowser = "other-browser";
  room.setOnline(Me.id, false, now);
  room.join(otherBrowser, Me, now);
}

function chat(demo: DemoRoom) {
  const [first, second] = demo.friends;
  if (!first || !second) return;
  demo.change((room, now) => {
    room.say(first.id, "Oi! Quantas rodadas?", now);
    room.say(second.id, "3 is fine, let's go", now);
  });
}

function openRound(demo: DemoRoom) {
  demo.start(demo.room.hostId);
}

function watchRound(demo: DemoRoom) {
  openRound(demo);
  watch(demo);
}

function playMatch(demo: DemoRoom, rank = (index: number) => index) {
  openRound(demo);
  while (demo.room.isPlaying) {
    watch(demo);
    guessAll(demo, rank);
    demo.change((room, now) => room.advance(room.hostId, room.phase, now));
  }
}

function watch(demo: DemoRoom) {
  demo.change((room, now) => {
    const { round, players } = room;
    if (!round) return;
    for (const id of players.keys()) {
      room.reportVideo(id, round.id, VideoStatus.Playing, now);
    }
  });
}

function guessAll(demo: DemoRoom, rank = (index: number) => index) {
  for (const [index, id] of [...demo.room.players.keys()].entries()) {
    guess(demo, id, rank(index));
  }
}

function guess(demo: DemoRoom, playerId: string, index: number) {
  demo.change((room, now) => {
    const { round } = room;
    if (!round) return;
    const pin = { ...missBy(round.video, index), isConfirmed: true };
    room.placeGuess(playerId, round.id, pin, now);
  });
}
