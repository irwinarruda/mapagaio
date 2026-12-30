import { z } from "zod/mini";
import { MatchOptions } from "~/modules/rooms/domain/match-options";
import { roomCodePattern } from "~/modules/rooms/domain/room-code";
import { RoomSettingsChange } from "~/modules/rooms/domain/room-settings";
import { defineEndpoint } from "~/shared/contracts/http/endpoint";
import {
  AdvanceRequestDTO,
  CreateRoomRequestDTO,
  CreateRoomResponseDTO,
  JoinRoomRequestDTO,
  ListRoomsResponseDTO,
  PlaceGuessRequestDTO,
  ReportVideoRequestDTO,
  RoomPreviewResponseDTO,
  SendMessageRequestDTO,
} from "./room";

const params = z.object({ code: z.string().check(z.regex(roomCodePattern)) });

export const roomEndpoints = {
  create: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms",
    body: CreateRoomRequestDTO,
    result: CreateRoomResponseDTO,
    status: 201,
  }),
  list: defineEndpoint({
    method: "GET",
    path: "/api/v1/rooms",
    result: ListRoomsResponseDTO,
  }),
  preview: defineEndpoint({
    method: "GET",
    path: "/api/v1/rooms/$code",
    params,
    result: RoomPreviewResponseDTO,
  }),
  events: defineEndpoint({
    method: "GET",
    path: "/api/v1/rooms/$code/events",
    params,
  }),
  join: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/me",
    params,
    body: JoinRoomRequestDTO,
  }),
  leave: defineEndpoint({
    method: "DELETE",
    path: "/api/v1/rooms/$code/me",
    params,
  }),
  setOptions: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/options",
    params,
    body: MatchOptions,
  }),
  setSettings: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/settings",
    params,
    body: RoomSettingsChange,
  }),
  sendMessage: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms/$code/messages",
    params,
    body: SendMessageRequestDTO,
  }),
  start: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms/$code/match",
    params,
  }),
  advance: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms/$code/match/advance",
    params,
    body: AdvanceRequestDTO,
  }),
  placeGuess: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/guess",
    params,
    body: PlaceGuessRequestDTO,
  }),
  reportVideo: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/video-report",
    params,
    body: ReportVideoRequestDTO,
  }),
};
