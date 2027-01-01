import type {
  CreateRoomRequestDTO,
  CreateRoomResponseDTO,
  JoinRoomRequestDTO,
  ListRoomsResponseDTO,
  PlaceGuessRequestDTO,
  ReportVideoRequestDTO,
  RoomPreviewResponseDTO,
} from "~/modules/rooms/contracts/http/room";
import type { MatchOptions } from "~/modules/rooms/domain/match-options";
import type { RoomPhase } from "~/modules/rooms/domain/room-phase";
import type { RoomSettingsChange } from "~/modules/rooms/domain/room-settings";

export type IRoomRepository = {
  createRoom(input: CreateRoomRequestDTO): Promise<CreateRoomResponseDTO>;
  previewRoom(code: string): Promise<RoomPreviewResponseDTO>;
  listRooms(): Promise<ListRoomsResponseDTO>;
  joinRoom(code: string, input: JoinRoomRequestDTO): Promise<void>;
  leaveRoom(code: string): Promise<void>;
  giveUpSeat(code: string): Promise<void>;
  setOptions(code: string, options: MatchOptions): Promise<void>;
  setSettings(code: string, change: RoomSettingsChange): Promise<void>;
  sendMessage(code: string, text: string): Promise<void>;
  startMatch(code: string): Promise<void>;
  advance(code: string, phase: RoomPhase): Promise<void>;
  placeGuess(code: string, guess: PlaceGuessRequestDTO): Promise<void>;
  reportVideo(code: string, report: ReportVideoRequestDTO): Promise<void>;
};
