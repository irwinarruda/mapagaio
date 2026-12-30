import type { Room, Round } from "~/modules/rooms/domain/room";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import type {
  PublicRoomDTO,
  RevealDTO,
  RoomDTO,
  RoomPreviewResponseDTO,
  RoundDTO,
} from "./room";

export function viewRoom(room: Room, meId: string, now: number): RoomDTO {
  const rounds = room.match?.rounds ?? [];
  const { round } = room;
  const isRoundOpen =
    room.phase === RoomPhase.Loading || room.phase === RoomPhase.Guessing;
  const finished = isRoundOpen ? rounds.slice(0, -1) : rounds;
  return {
    code: room.code,
    isSolo: room.isSolo,
    phase: room.phase,
    serverNow: now,
    phaseEndsAt: room.phaseEndsAt,
    meId,
    hostId: room.hostId,
    options: room.options,
    settings: {
      ...room.settings,
      hasPassword: room.hasPassword,
      password: meId === room.hostId ? room.password : undefined,
    },
    players: [...room.players.values()].map((player) => ({
      id: player.id,
      name: player.name,
      emoji: player.emoji,
      color: player.color,
      isOnline: player.isOnline,
      hasGuessed: round?.guesses.get(player.id)?.isConfirmed ?? false,
      total: room.totalOf(player.id),
    })),
    messages: room.messages.map(({ sentAt: _sentAt, ...message }) => message),
    roundNumber: rounds.length,
    roundCount: room.match?.options.rounds ?? room.options.rounds,
    round: round && isRoundOpen ? viewRound(round, meId) : undefined,
    reveals: finished.map(viewReveal),
  };
}

export function previewRoom(room: Room, key?: string): RoomPreviewResponseDTO {
  return {
    isMember: key !== undefined && room.findSeat(key) !== undefined,
    asksPassword: room.asksPassword(key),
    isPlaying: room.isPlaying,
    players: [...room.players.values()].map(({ name, emoji, isOnline }) => ({
      name,
      emoji,
      isOnline,
    })),
  };
}

export function listRoom(room: Room): PublicRoomDTO {
  const host = room.players.get(room.hostId);
  return {
    code: room.code,
    hostName: host?.name ?? "",
    hostEmoji: host?.emoji ?? "",
    playerCount: room.players.size,
    maxPlayers: room.settings.maxPlayers,
    isPlaying: room.isPlaying,
    hasPassword: room.hasPassword,
  };
}

function viewRound(round: Round, meId: string): RoundDTO {
  const guess = round.guesses.get(meId);
  return {
    id: round.id,
    youtubeId: round.video.youtubeId,
    startSeconds: round.startSeconds,
    endSeconds: round.video.endSeconds,
    myGuess: guess && {
      lat: guess.lat,
      lng: guess.lng,
      isConfirmed: guess.isConfirmed,
    },
  };
}

function viewReveal({ id, video, results }: Round): RevealDTO {
  const { lat, lng, city, spot, country, youtubeId, evidence } = video;
  return {
    roundId: id,
    place: { lat, lng, city, spot, country },
    credit: { youtubeId, title: evidence.title, channel: evidence.channel },
    results,
  };
}
