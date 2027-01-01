import type {
  JoinRoomRequestDTO,
  ListRoomsResponseDTO,
  PlaceGuessRequestDTO,
  ReportVideoRequestDTO,
  RoomDTO,
  RoomPreviewResponseDTO,
} from "~/modules/rooms/contracts/http/room";
import {
  listRoom,
  previewRoom,
  viewRoom,
} from "~/modules/rooms/contracts/http/room-view";
import {
  type MatchOptions,
  toAreaFilter,
  toVideoFilter,
} from "~/modules/rooms/domain/match-options";
import type { Profile } from "~/modules/rooms/domain/profile";
import { Room } from "~/modules/rooms/domain/room";
import { createRoomCode } from "~/modules/rooms/domain/room-code";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import type { RoomSettingsChange } from "~/modules/rooms/domain/room-settings";
import type { SchedulerGateway } from "~/modules/rooms/server/gateways/scheduler";
import type { RoomRepository } from "~/modules/rooms/server/repositories/room.repository";
import { toPlayerId } from "~/modules/rooms/server/utils/player-id";
import type { Random } from "~/modules/videos/domain/draw-video";
import type { VideoService } from "~/modules/videos/server/services/video.service";
import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from "~/server/shared/errors/application-errors";
import {
  AnalyticsEvent,
  type AnalyticsGateway,
  type AnalyticsProperties,
} from "~/server/shared/gateways/analytics";

const ListedRooms = 12;
export const MaxRooms = 2_000;

type Listener = (room: RoomDTO) => void;

type Subscription = {
  playerId: string;
  send: Listener;
  close: () => void;
};

export type RoomServiceOptions = {
  clock: () => number;
  random: Random;
};

export class RoomService {
  private readonly subscriptions = new Map<string, Set<Subscription>>();
  private readonly cancelTick = new Map<string, () => void>();

  constructor(
    private readonly rooms: RoomRepository,
    private readonly videos: Pick<VideoService, "findVideos">,
    private readonly scheduler: SchedulerGateway,
    private readonly analytics: AnalyticsGateway,
    private readonly options: RoomServiceOptions,
  ) {}

  createRoom(session: string, profile: Profile, isSolo: boolean) {
    const { clock, random } = this.options;
    if (this.rooms.countRooms() >= MaxRooms) {
      throw new ServiceUnavailableException(
        "server-full",
        "Try again in a few minutes.",
      );
    }
    let code = createRoomCode(random);
    while (this.rooms.findRoom(code)) code = createRoomCode(random);
    const room = new Room({ code, isSolo, now: clock(), random });
    room.join(toPlayerId(session, code), profile, clock());
    this.rooms.saveRoom(room);
    this.publish(room);
    return code;
  }

  previewRoom(code: string, session?: string): RoomPreviewResponseDTO {
    const room = this.getRoom(code);
    return previewRoom(room, session && toPlayerId(session, code));
  }

  hasJoined(code: string, session: string) {
    const room = this.rooms.findRoom(code);
    return room ? room.hasJoined(toPlayerId(session, code)) : false;
  }

  listRooms(): ListRoomsResponseDTO {
    const listed = this.rooms.listRooms().filter(({ isListed }) => isListed);
    return { rooms: listed.slice(-ListedRooms).reverse().map(listRoom) };
  }

  joinRoom(
    code: string,
    session: string,
    { profile, password }: JoinRoomRequestDTO,
  ) {
    const room = this.getRoom(code);
    const key = toPlayerId(session, code);
    room.join(key, profile, this.options.clock(), password);
    this.publish(room);
  }

  leaveRoom(code: string, session: string) {
    this.change(code, session, (room, id, now) => {
      room.leave(id, now);
      this.closeStreams(code, id);
    });
  }

  giveUpSeat(code: string, session: string) {
    const room = this.getRoom(code);
    const { id } = this.getSeat(room, session);
    room.giveUpSeat(id, this.options.clock());
    this.closeStreams(code, id);
    if (room.isVacant) this.deleteRoom(code);
    else this.publish(room);
  }

  setOptions(code: string, session: string, options: MatchOptions) {
    this.change(code, session, (room, id) => room.setOptions(id, options));
  }

  setSettings(code: string, session: string, change: RoomSettingsChange) {
    this.change(code, session, (room, id) => room.setSettings(id, change));
  }

  sendMessage(code: string, session: string, text: string) {
    this.change(code, session, (room, id, now) => room.say(id, text, now));
  }

  startMatch(code: string, session: string) {
    this.change(code, session, (room, id, now) => {
      const pool = this.videos.findVideos(toVideoFilter(room.options));
      const places = this.videos.findVideos(toAreaFilter(room.options));
      room.start(id, pool, places, now);
      this.analytics.capture(AnalyticsEvent.MatchStarted, describeMatch(room));
    });
  }

  advance(code: string, session: string, phase: RoomPhase) {
    this.change(code, session, (room, id, now) =>
      this.moveOn(room, () => room.advance(id, phase, now)),
    );
  }

  placeGuess(code: string, session: string, guess: PlaceGuessRequestDTO) {
    const { roundId, ...pin } = guess;
    this.change(code, session, (room, id, now) =>
      room.placeGuess(id, roundId, pin, now),
    );
  }

  reportVideo(code: string, session: string, report: ReportVideoRequestDTO) {
    this.change(code, session, (room, id, now) =>
      room.reportVideo(id, report.roundId, report.status, now),
    );
  }

  subscribe(
    code: string,
    session: string,
    send: Listener,
    close: () => void = () => {},
  ) {
    const room = this.getRoom(code);
    const playerId = this.getSeat(room, session).id;
    const subscription = { playerId, send, close };
    const open = this.subscriptions.get(code) ?? new Set();
    this.subscriptions.set(code, open.add(subscription));
    room.setOnline(playerId, true, this.options.clock());
    this.publish(room);
    return () => {
      if (!open.delete(subscription)) return;
      const isStillOpen = [...open].some(
        (other) => other.playerId === playerId,
      );
      if (isStillOpen) return;
      room.setOnline(playerId, false, this.options.clock());
      this.publish(room);
    };
  }

  private closeStreams(code: string, playerId: string) {
    const open = this.subscriptions.get(code) ?? new Set();
    for (const subscription of [...open]) {
      if (subscription.playerId !== playerId) continue;
      open.delete(subscription);
      subscription.close();
    }
  }

  private change(
    code: string,
    session: string,
    apply: (room: Room, playerId: string, now: number) => void,
  ) {
    const room = this.getRoom(code);
    apply(room, this.getSeat(room, session).id, this.options.clock());
    this.publish(room);
  }

  private getSeat(room: Room, session: string) {
    const seat = room.findSeat(toPlayerId(session, room.code));
    if (seat) return seat;
    throw new ForbiddenException("not-a-player", "Join the room first.");
  }

  private getRoom(code: string) {
    const room = this.rooms.findRoom(code);
    if (!room) throw new NotFoundException("room-not-found");
    return room;
  }

  private publish(room: Room) {
    this.schedule(room);
    const now = this.options.clock();
    for (const { playerId, send } of this.subscriptions.get(room.code) ?? []) {
      send(viewRoom(room, playerId, now));
    }
  }

  private schedule(room: Room) {
    this.stopTick(room.code);
    const { deadline } = room;
    if (deadline === undefined) return;
    this.cancelTick.set(
      room.code,
      this.scheduler.runAt(deadline, () => this.tick(room)),
    );
  }

  private stopTick(code: string) {
    const cancelTick = this.cancelTick.get(code);
    if (cancelTick) cancelTick();
    this.cancelTick.delete(code);
  }

  private deleteRoom(code: string) {
    this.stopTick(code);
    this.subscriptions.delete(code);
    this.rooms.deleteRoom(code);
  }

  private tick(room: Room) {
    const now = this.options.clock();
    if (room.isAbandoned(now)) {
      this.deleteRoom(room.code);
      return;
    }
    this.moveOn(room, () => room.tick(now));
    this.publish(room);
  }

  private moveOn(room: Room, step: () => void) {
    const before = room.phase;
    step();
    if (room.phase === before || room.phase !== RoomPhase.Finished) return;
    this.analytics.capture(AnalyticsEvent.MatchFinished, describeMatch(room));
  }
}

function describeMatch({
  isSolo,
  players,
  options,
}: Room): AnalyticsProperties {
  return {
    is_solo: isSolo,
    player_count: players.size,
    round_count: options.rounds,
    round_seconds: options.seconds,
    scope: options.location.scope,
  };
}
