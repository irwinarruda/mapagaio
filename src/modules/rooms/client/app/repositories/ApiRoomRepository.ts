import type { ApiClient } from "~/client/shared/app/gateways/ApiClient";
import type {
  CreateRoomRequestDTO,
  JoinRoomRequestDTO,
  PlaceGuessRequestDTO,
  ReportVideoRequestDTO,
} from "~/modules/rooms/contracts/http/room";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import type { MatchOptions } from "~/modules/rooms/domain/match-options";
import type { RoomPhase } from "~/modules/rooms/domain/room-phase";
import type { RoomSettingsChange } from "~/modules/rooms/domain/room-settings";
import type { IRoomRepository } from "./IRoomRepository";

export class ApiRoomRepository implements IRoomRepository {
  constructor(private readonly client: ApiClient) {}

  createRoom(input: CreateRoomRequestDTO) {
    return this.client.call(RoomEndpoints.create, { body: input });
  }

  previewRoom(code: string) {
    return this.client.call(RoomEndpoints.preview, { params: { code } });
  }

  listRooms() {
    return this.client.call(RoomEndpoints.list, {});
  }

  joinRoom(code: string, body: JoinRoomRequestDTO) {
    return this.client.call(RoomEndpoints.join, { params: { code }, body });
  }

  leaveRoom(code: string) {
    return this.client.call(RoomEndpoints.leave, {
      params: { code },
      keepalive: true,
    });
  }

  giveUpSeat(code: string) {
    return this.client.call(RoomEndpoints.giveUpSeat, { params: { code } });
  }

  setOptions(code: string, options: MatchOptions) {
    return this.client.call(RoomEndpoints.setOptions, {
      params: { code },
      body: options,
    });
  }

  setSettings(code: string, change: RoomSettingsChange) {
    return this.client.call(RoomEndpoints.setSettings, {
      params: { code },
      body: change,
    });
  }

  sendMessage(code: string, text: string) {
    return this.client.call(RoomEndpoints.sendMessage, {
      params: { code },
      body: { text },
    });
  }

  startMatch(code: string) {
    return this.client.call(RoomEndpoints.start, { params: { code } });
  }

  advance(code: string, phase: RoomPhase) {
    return this.client.call(RoomEndpoints.advance, {
      params: { code },
      body: { phase },
    });
  }

  placeGuess(code: string, guess: PlaceGuessRequestDTO) {
    return this.client.call(RoomEndpoints.placeGuess, {
      params: { code },
      body: guess,
      keepalive: true,
    });
  }

  reportVideo(code: string, report: ReportVideoRequestDTO) {
    return this.client.call(RoomEndpoints.reportVideo, {
      params: { code },
      body: report,
    });
  }
}
