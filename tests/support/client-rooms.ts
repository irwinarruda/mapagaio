import type { IGameSoundGateway } from "~/modules/rooms/client/app/gateways/IGameSoundGateway";
import type {
  IRoomStreamGateway,
  RoomStreamHandlers,
} from "~/modules/rooms/client/app/gateways/IRoomStreamGateway";
import type { IRoomRepository } from "~/modules/rooms/client/app/repositories/IRoomRepository";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import { DefaultRoomSettings } from "~/modules/rooms/domain/room-settings";

export function createRoomDTO(change: Partial<RoomDTO> = {}): RoomDTO {
  return {
    code: "ABCDE",
    isSolo: false,
    phase: RoomPhase.Lobby,
    serverNow: Date.now(),
    meId: "me",
    hostId: "me",
    options: DefaultMatchOptions,
    settings: { ...DefaultRoomSettings, hasPassword: false },
    players: [
      createPlayer("me", "Irene"),
      { ...createPlayer("tom", "Tom"), color: 1 },
    ],
    messages: [],
    roundNumber: 0,
    roundCount: 5,
    reveals: [],
    ...change,
  };
}

function createPlayer(id: string, name: string) {
  return {
    id,
    name,
    emoji: "🦜",
    color: 0,
    isOnline: true,
    hasGuessed: false,
    total: 0,
  };
}

export const openRound = {
  id: 7,
  youtubeId: "abcdefghijk",
  startSeconds: 100,
  endSeconds: 600,
};

export class ManualRoomStream implements IRoomStreamGateway {
  handlers?: RoomStreamHandlers;
  isClosed = false;

  open(_code: string, handlers: RoomStreamHandlers) {
    this.handlers = handlers;
    this.isClosed = false;
    return () => {
      this.isClosed = true;
    };
  }
}

export const chimeMs = 4_200;
export const countdownMs = 2_700;

export function createGameSounds() {
  return {
    load: vi.fn(async () => {}),
    unlockOnTap: vi.fn(() => () => {}),
    setVolume: vi.fn<IGameSoundGateway["setVolume"]>(),
    playStartChime: vi.fn<IGameSoundGateway["playStartChime"]>(
      async () => chimeMs,
    ),
    playCountdown: vi.fn<IGameSoundGateway["playCountdown"]>(
      async () => countdownMs,
    ),
    playClockTick: vi.fn<IGameSoundGateway["playClockTick"]>(),
    silence: vi.fn(),
  } satisfies IGameSoundGateway;
}

export function createRoomRepository(
  change: Partial<IRoomRepository> = {},
): IRoomRepository {
  return {
    createRoom: vi.fn(async () => ({ code: "ABCDE" })),
    previewRoom: vi.fn(async () => ({
      isMember: true,
      asksPassword: false,
      isPlaying: false,
      players: [],
    })),
    listRooms: vi.fn(async () => ({ rooms: [] })),
    joinRoom: vi.fn(async () => {}),
    setSettings: vi.fn(async () => {}),
    leaveRoom: vi.fn(async () => {}),
    giveUpSeat: vi.fn(async () => {}),
    setOptions: vi.fn(async () => {}),
    sendMessage: vi.fn(async () => {}),
    startMatch: vi.fn(async () => {}),
    advance: vi.fn(async () => {}),
    placeGuess: vi.fn(async () => {}),
    reportVideo: vi.fn(async () => {}),
    ...change,
  };
}
