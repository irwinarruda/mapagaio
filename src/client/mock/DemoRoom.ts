import { ApiError } from "~/client/shared/error/ApiError";
import type { RoomStreamHandlers } from "~/modules/rooms/client/app/gateways/IRoomStreamGateway";
import { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { viewRoom } from "~/modules/rooms/contracts/http/room-view";
import type { Coordinates } from "~/modules/rooms/domain/coordinates";
import {
  toAreaFilter,
  toVideoFilter,
} from "~/modules/rooms/domain/match-options";
import { Room } from "~/modules/rooms/domain/room";
import { RoomPhase, VideoStatus } from "~/modules/rooms/domain/room-phase";
import type { Video } from "~/modules/videos/domain/video";
import {
  matchesFilter,
  type VideoFilter,
} from "~/modules/videos/domain/video-filter";
import { ValidationException } from "~/shared/domain/domain-errors";
import { type Friend, Me, Replies } from "./friends";
import { Trouble } from "./Trouble";

const ArrivalMs = 1_500;
const ReplyMs = 1_200;
const VideoMs = 800;
const ThinkingMs = 5_000;
const Absence = { round: 2, fromMs: 2_000, toMs: 7_000 };

type PlayerChange = (room: Room, playerId: string, now: number) => void;
type RoomChange = (room: Room, now: number) => void;

type DemoRoomInput = {
  code: string;
  isSolo?: boolean;
  isStill?: boolean;
  trouble?: Trouble;
  videos: readonly Video[];
};

export class DemoRoom {
  readonly room: Room;
  readonly trouble?: Trouble;
  friends: Friend[] = [];
  private readonly isStill: boolean;
  private readonly videos: readonly Video[];
  private readonly listeners = new Set<RoomStreamHandlers>();
  private readonly plans = new Set<ReturnType<typeof setTimeout>>();
  private tick?: ReturnType<typeof setTimeout>;
  private lastMoment = "";
  private replyCount = 0;
  private isCutOff = false;

  constructor({
    code,
    videos,
    trouble,
    isSolo = false,
    isStill = false,
  }: DemoRoomInput) {
    this.room = new Room({ code, isSolo, now: Date.now(), random: drawFirst });
    this.videos = videos;
    this.trouble = trouble;
    this.isStill = isStill;
  }

  get isWatched() {
    return this.listeners.size > 0;
  }

  get myId() {
    return this.room.findSeat(Me.id)?.id ?? Me.id;
  }

  act(change: PlayerChange) {
    if (this.trouble === Trouble.Offline) throw new TypeError("offline");
    this.change((room, now) => change(room, this.myId, now));
  }

  change(change: RoomChange) {
    try {
      change(this.room, Date.now());
    } catch (error) {
      if (!(error instanceof ValidationException)) throw error;
      throw new ApiError(error.message, 400);
    }
    this.publish();
  }

  listen(handlers: RoomStreamHandlers) {
    this.listeners.add(handlers);
    this.isCutOff = false;
    this.change((room, now) => room.setOnline(this.myId, true, now));
    if (this.trouble === Trouble.Offline) {
      this.isCutOff = true;
      handlers.onInterrupted();
    }
    return () => {
      if (!this.listeners.delete(handlers)) return;
      this.change((room, now) => room.setOnline(this.myId, false, now));
    };
  }

  sit(player: Friend) {
    this.change((room, now) => enter(room, player, now));
  }

  seat(friends: Friend[]) {
    this.friends = friends;
    this.change((room, now) => {
      for (const friend of friends) enter(room, friend, now);
    });
  }

  expect(friends: Friend[]) {
    this.friends = friends;
    for (const [index, friend] of friends.entries()) {
      this.plan(ArrivalMs * (index + 1), (room, now) =>
        enter(room, friend, now),
      );
    }
  }

  start(id = this.myId) {
    this.change((room, now) => {
      const pool = this.findVideos(toVideoFilter(room.options));
      const places = this.findVideos(toAreaFilter(room.options));
      room.start(id, pool, places, now);
    });
  }

  reply() {
    const friend = this.friends[this.replyCount % this.friends.length];
    const text = Replies[this.replyCount % Replies.length];
    if (!friend || !text || !this.room.players.has(friend.id)) return;
    this.replyCount += 1;
    this.plan(ReplyMs, (room, now) => room.say(friend.id, text, now));
  }

  stop() {
    clearTimeout(this.tick);
    for (const plan of this.plans) clearTimeout(plan);
    this.plans.clear();
  }

  private publish() {
    if (!this.isStill) {
      this.scheduleTick();
      this.followMatch();
    }
    if (this.isCutOff) return;
    for (const { onRoom } of this.listeners) {
      onRoom(RoomDTO.parse(viewRoom(this.room, this.myId, Date.now())));
    }
  }

  private scheduleTick() {
    clearTimeout(this.tick);
    const { deadline } = this.room;
    if (deadline === undefined) return;
    this.tick = setTimeout(
      () => this.runTick(),
      Math.max(0, deadline - Date.now()),
    );
  }

  private runTick() {
    if (this.room.isAbandoned(Date.now())) this.stop();
    else this.change((room, now) => room.tick(now));
  }

  private followMatch() {
    const { phase, round, match } = this.room;
    const moment = `${phase} ${round?.id}`;
    if (moment === this.lastMoment) return;
    this.lastMoment = moment;
    if (phase === RoomPhase.Loading && round) this.watchVideo(round.id);
    if (phase !== RoomPhase.Guessing || !round) return;
    this.guessNear(round.id, round.video);
    if (match?.rounds.length === Absence.round) this.dropOut();
  }

  private watchVideo(roundId: number) {
    for (const { id } of this.friends) {
      this.plan(VideoMs, (room, now) =>
        room.reportVideo(id, roundId, VideoStatus.Playing, now),
      );
    }
  }

  private guessNear(roundId: number, place: Coordinates) {
    for (const [index, { id }] of this.friends.entries()) {
      this.plan(ThinkingMs + index * 1_000, (room, now) => {
        const isOpen =
          room.phase === RoomPhase.Guessing && room.round?.id === roundId;
        if (!isOpen || !room.players.has(id)) return;
        const pin = { ...missBy(place, index), isConfirmed: true };
        room.placeGuess(id, roundId, pin, now);
      });
    }
  }

  private dropOut() {
    const friend = this.friends.at(-1);
    if (!friend) return;
    this.plan(Absence.fromMs, (room, now) =>
      room.setOnline(friend.id, false, now),
    );
    this.plan(Absence.toMs, (room, now) =>
      room.setOnline(friend.id, true, now),
    );
  }

  private plan(ms: number, change: RoomChange) {
    const plan = setTimeout(() => {
      this.plans.delete(plan);
      this.change(change);
    }, ms);
    this.plans.add(plan);
  }

  private findVideos(filter: VideoFilter) {
    return this.videos.filter((video) => matchesFilter(video, filter));
  }
}

function enter(room: Room, friend: Friend, now: number) {
  room.join(friend.id, friend, now);
  room.setOnline(friend.id, true, now);
}

export function missBy({ lat, lng }: Coordinates, index: number) {
  const degrees = 1 + ((index * 7) % 23);
  return {
    lat: lat < 0 ? lat + degrees : lat - degrees,
    lng: lng < 0 ? lng + degrees * 2 : lng - degrees * 2,
  };
}

function drawFirst() {
  return 0;
}
