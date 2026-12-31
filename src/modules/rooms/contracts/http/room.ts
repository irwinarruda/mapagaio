import { z } from "zod/mini";
import { MatchOptions } from "~/modules/rooms/domain/match-options";
import { Profile } from "~/modules/rooms/domain/profile";
import { MaxMessageLength } from "~/modules/rooms/domain/room";
import {
  MessageKind,
  RoomPhase,
  VideoStatus,
} from "~/modules/rooms/domain/room-phase";
import { Password, RoomSettings } from "~/modules/rooms/domain/room-settings";
import { TurnstileToken } from "~/shared/contracts/http/turnstile";

export const CoordinatesDTO = z.object({
  lat: z.number().check(z.minimum(-90), z.maximum(90)),
  lng: z.number().check(z.minimum(-180), z.maximum(180)),
});
export type CoordinatesDTO = z.infer<typeof CoordinatesDTO>;

export const PlayerDTO = z.object({
  id: z.string(),
  name: z.string(),
  emoji: z.string(),
  color: z.int(),
  isOnline: z.boolean(),
  hasGuessed: z.boolean(),
  total: z.int(),
});
export type PlayerDTO = z.infer<typeof PlayerDTO>;

export const MessageDTO = z.object({
  id: z.int(),
  kind: z.enum(MessageKind),
  playerId: z.string(),
  name: z.string(),
  emoji: z.string(),
  text: z.string(),
});
export type MessageDTO = z.infer<typeof MessageDTO>;

export const RoundDTO = z.object({
  id: z.int(),
  youtubeId: z.string(),
  startSeconds: z.int(),
  endSeconds: z.int(),
  myGuess: z.optional(z.extend(CoordinatesDTO, { isConfirmed: z.boolean() })),
});
export type RoundDTO = z.infer<typeof RoundDTO>;

export const RevealDTO = z.object({
  roundId: z.int(),
  place: z.extend(CoordinatesDTO, {
    city: z.object({ en: z.string(), "pt-BR": z.string() }),
    spot: z.optional(z.string()),
    country: z.string(),
  }),
  credit: z.object({
    youtubeId: z.string(),
    title: z.string(),
    channel: z.string(),
  }),
  results: z.array(
    z.object({
      playerId: z.string(),
      guess: z.optional(CoordinatesDTO),
      distanceKm: z.optional(z.number()),
      points: z.int(),
      bonus: z.int(),
    }),
  ),
});
export type RevealDTO = z.infer<typeof RevealDTO>;

export const RoomDTO = z.object({
  code: z.string(),
  isSolo: z.boolean(),
  phase: z.enum(RoomPhase),
  serverNow: z.number(),
  phaseEndsAt: z.optional(z.number()),
  meId: z.string(),
  hostId: z.string(),
  options: MatchOptions,
  settings: z.extend(RoomSettings, {
    hasPassword: z.boolean(),
    password: z.optional(z.string()),
  }),
  players: z.array(PlayerDTO),
  messages: z.array(MessageDTO),
  roundNumber: z.int(),
  roundCount: z.int(),
  round: z.optional(RoundDTO),
  reveals: z.array(RevealDTO),
});
export type RoomDTO = z.infer<typeof RoomDTO>;

export const CreateRoomRequestDTO = z.object({
  profile: Profile,
  isSolo: z.boolean(),
  turnstileToken: z.optional(TurnstileToken),
});
export type CreateRoomRequestDTO = z.infer<typeof CreateRoomRequestDTO>;

export const CreateRoomResponseDTO = z.object({ code: z.string() });
export type CreateRoomResponseDTO = z.infer<typeof CreateRoomResponseDTO>;

export const RoomPreviewResponseDTO = z.object({
  isMember: z.boolean(),
  asksPassword: z.boolean(),
  isPlaying: z.boolean(),
  players: z.array(
    z.object({ name: z.string(), emoji: z.string(), isOnline: z.boolean() }),
  ),
});
export type RoomPreviewResponseDTO = z.infer<typeof RoomPreviewResponseDTO>;

export const PublicRoomDTO = z.object({
  code: z.string(),
  hostName: z.string(),
  hostEmoji: z.string(),
  playerCount: z.int(),
  maxPlayers: z.int(),
  isPlaying: z.boolean(),
  hasPassword: z.boolean(),
});
export type PublicRoomDTO = z.infer<typeof PublicRoomDTO>;

export const ListRoomsResponseDTO = z.object({
  rooms: z.array(PublicRoomDTO),
});
export type ListRoomsResponseDTO = z.infer<typeof ListRoomsResponseDTO>;

export const JoinRoomRequestDTO = z.object({
  profile: Profile,
  password: z.optional(Password),
  turnstileToken: z.optional(TurnstileToken),
});
export type JoinRoomRequestDTO = z.infer<typeof JoinRoomRequestDTO>;

export const SendMessageRequestDTO = z.object({
  text: z
    .string()
    .check(z.trim(), z.minLength(1), z.maxLength(MaxMessageLength)),
});

export const AdvanceRequestDTO = z.object({ phase: z.enum(RoomPhase) });

export const PlaceGuessRequestDTO = z.extend(CoordinatesDTO, {
  roundId: z.int(),
  isConfirmed: z.boolean(),
});
export type PlaceGuessRequestDTO = z.infer<typeof PlaceGuessRequestDTO>;

export const ReportVideoRequestDTO = z.object({
  roundId: z.int(),
  status: z.enum(VideoStatus),
});
export type ReportVideoRequestDTO = z.infer<typeof ReportVideoRequestDTO>;
