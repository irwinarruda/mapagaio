import { z } from "zod/mini";
import { MatchOptions } from "~/modules/rooms/domain/match-options";
import { RoomCodePattern } from "~/modules/rooms/domain/room-code";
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

const Params = z.object({ code: z.string().check(z.regex(RoomCodePattern)) });

export const RoomEndpoints = {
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
    params: Params,
    result: RoomPreviewResponseDTO,
  }),
  events: defineEndpoint({
    method: "GET",
    path: "/api/v1/rooms/$code/events",
    params: Params,
  }),
  join: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/me",
    params: Params,
    body: JoinRoomRequestDTO,
  }),
  leave: defineEndpoint({
    method: "DELETE",
    path: "/api/v1/rooms/$code/me",
    params: Params,
  }),
  giveUpSeat: defineEndpoint({
    method: "DELETE",
    path: "/api/v1/rooms/$code/me/seat",
    params: Params,
  }),
  setOptions: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/options",
    params: Params,
    body: MatchOptions,
  }),
  setSettings: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/settings",
    params: Params,
    body: RoomSettingsChange,
  }),
  sendMessage: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms/$code/messages",
    params: Params,
    body: SendMessageRequestDTO,
  }),
  start: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms/$code/match",
    params: Params,
  }),
  advance: defineEndpoint({
    method: "POST",
    path: "/api/v1/rooms/$code/match/advance",
    params: Params,
    body: AdvanceRequestDTO,
  }),
  placeGuess: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/guess",
    params: Params,
    body: PlaceGuessRequestDTO,
  }),
  reportVideo: defineEndpoint({
    method: "PUT",
    path: "/api/v1/rooms/$code/video-report",
    params: Params,
    body: ReportVideoRequestDTO,
  }),
};
