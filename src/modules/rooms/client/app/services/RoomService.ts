import { container } from "~/client/shared/container";
import { ApiError } from "~/client/shared/error/ApiError";
import type { ServiceCreator } from "~/client/shared/stores/app";
import { Seat } from "~/modules/rooms/client/app/entities/Seat";
import { readProfile } from "~/modules/rooms/client/app/services/PlayerService";
import { findMe, labelPlayer } from "~/modules/rooms/client/app/utils/players";
import type {
  PublicRoomDTO,
  RoomDTO,
  RoomPreviewResponseDTO,
} from "~/modules/rooms/contracts/http/room";
import type { Coordinates } from "~/modules/rooms/domain/coordinates";
import type { MatchOptions } from "~/modules/rooms/domain/match-options";
import type { Profile } from "~/modules/rooms/domain/profile";
import {
  MessageKind,
  RoomPhase,
  type VideoStatus,
} from "~/modules/rooms/domain/room-phase";
import type { RoomSettingsChange } from "~/modules/rooms/domain/room-settings";

export interface PinnedGuess extends Coordinates {
  roundId: number;
  isConfirmed: boolean;
}

export interface KeptSeat {
  code: string;
  others: string[];
}

export interface RoomService {
  seat: Seat;
  room?: RoomDTO;
  roomPreview?: RoomPreviewResponseDTO;
  clockOffsetMs: number;
  isReconnecting: boolean;
  isRoomBusy: boolean;
  roomError?: string;
  guess?: PinnedGuess;
  keptSeat?: KeptSeat;
  publicRooms: PublicRoomDTO[];
  readMessageId: number;
  chatDraft: string;
  codeDraft: string;
  passwordDraft: string;
  isMapOpen: boolean;
  isChatOpen: boolean;
  createRoom: (fallbackName?: string) => Promise<string | undefined>;
  findKeptSeat: () => Promise<void>;
  enterRoom: (code: string) => Promise<void>;
  watchPublicRooms: () => () => void;
  joinRoom: (code: string, seat?: Profile) => Promise<boolean>;
  joinFromHome: (code: string) => Promise<boolean>;
  closeRoom: () => void;
  leaveRoom: () => Promise<void>;
  setOptions: (change: Partial<MatchOptions>) => Promise<void>;
  setSettings: (change: RoomSettingsChange) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  startMatch: () => Promise<void>;
  advance: () => Promise<void>;
  placePin: (pin: Coordinates) => Promise<void>;
  confirmGuess: () => Promise<void>;
  reportVideo: (roundId: number, status: VideoStatus) => Promise<void>;
  writeDraft: (text: string) => void;
  writeCode: (code: string) => void;
  writePassword: (password: string) => void;
  openMap: () => void;
  closeMap: () => void;
  toggleMap: () => void;
  setChatOpen: (isChatOpen: boolean) => void;
  readMessages: () => void;
  dismissRoomError: () => void;
}

const retryMs = 3_000;
const publicRoomsMs = 10_000;
const offlineCode = "offline";
const lostSeatCode = "not-a-player";
const passwordNeededCode = "password-needed";
const tooManyRequests = 429;

export const createRoomService: ServiceCreator<RoomService> = (set, get) => {
  let closeStream: (() => void) | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let openCode: string | undefined;
  let entries = 0;
  let running = 0;
  let pinRetry: ReturnType<typeof setTimeout> | undefined;
  let savedOptions: MatchOptions | undefined;
  let unsavedOptions: MatchOptions | undefined;

  const emptyRoom = {
    room: undefined,
    roomPreview: undefined,
    guess: undefined,
    readMessageId: 0,
    chatDraft: "",
    codeDraft: "",
    passwordDraft: "",
    isMapOpen: false,
    isChatOpen: false,
    isReconnecting: false,
    roomError: undefined,
  };

  function stopStream() {
    clearTimeout(retry);
    closeStream?.();
    closeStream = undefined;
  }

  function emptyTheRoom(change: Pick<RoomService, "seat" | "roomPreview">) {
    stopStream();
    clearTimeout(pinRetry);
    savedOptions = undefined;
    unsavedOptions = undefined;
    set({ ...emptyRoom, ...change });
  }

  function isStillIn(code: string) {
    return get().room?.code === code;
  }

  function openStream(code: string) {
    entries += 1;
    stopStream();
    closeStream = container.get("IRoomStreamGateway").open(code, {
      onRoom: receiveRoom,
      onInterrupted: () => set({ isReconnecting: true }),
      onRefused: () => retryLater(code),
      onWake: () => void get().enterRoom(code),
    });
  }

  function retryLater(code: string) {
    set({ isReconnecting: true });
    clearTimeout(retry);
    retry = setTimeout(() => void get().enterRoom(code), retryMs);
  }

  function receiveRoom(room: RoomDTO) {
    const { guess, isMapOpen, isChatOpen, room: before } = get();
    const { round } = room;
    const mine = round?.myGuess;
    let nextGuess = guess?.roundId === round?.id ? guess : undefined;
    if (round && mine && (!nextGuess || mine.isConfirmed)) {
      nextGuess = { ...mine, roundId: round.id };
    }
    const isRevealing =
      room.phase === RoomPhase.Reveal && before?.phase !== RoomPhase.Reveal;
    savedOptions = room.options;
    get().rememberRoom(room.code);
    set({
      room: { ...room, options: unsavedOptions ?? room.options },
      guess: nextGuess,
      isMapOpen: isMapOpen && canGuess({ room, guess: nextGuess }),
      isChatOpen: isChatOpen && !isRevealing,
      seat: Seat.Inside,
      isReconnecting: false,
      clockOffsetMs: room.serverNow - Date.now(),
    });
  }

  async function attempt<Result>(action: () => Promise<Result>) {
    running += 1;
    set({ isRoomBusy: true, roomError: undefined });
    try {
      return await action();
    } catch (error) {
      set({ roomError: toErrorCode(error) });
      return undefined;
    } finally {
      running -= 1;
      set({ isRoomBusy: running > 0 });
    }
  }

  async function findPublicRooms() {
    try {
      const { rooms } = await container.get("IRoomRepository").listRooms();
      set({ publicRooms: rooms });
    } catch {
      set({ publicRooms: [] });
    }
  }

  async function takeSeatBack(room: RoomDTO) {
    const me = findMe(room);
    if (!me) return false;
    const { code } = room;
    const { name, emoji } = me;
    await container.get("IRoomRepository").joinRoom(code, {
      profile: { name, emoji },
    });
    if (openCode === code) openStream(code);
    return true;
  }

  async function act(action: (room: RoomDTO) => Promise<void>) {
    const { room } = get();
    if (!room) return false;
    const wasDone = await attempt(async () => {
      try {
        await action(room);
      } catch (error) {
        const hasLostSeat =
          toErrorCode(error) === lostSeatCode && isSeatFree(room);
        if (!hasLostSeat || !(await takeSeatBack(room))) throw error;
        await action(room);
      }
      return true;
    });
    return wasDone ?? false;
  }

  async function sendGuess({ code }: RoomDTO, guess: PinnedGuess) {
    const previous = get().guess;
    clearTimeout(pinRetry);
    set({ guess, isMapOpen: get().isMapOpen && !guess.isConfirmed });
    const wasSent = await act(() =>
      container.get("IRoomRepository").placeGuess(code, guess),
    );
    if (wasSent || !isStillIn(code)) return;
    if (guess.isConfirmed) set({ guess: previous });
    if (get().roomError === offlineCode) {
      pinRetry = setTimeout(resendPin, retryMs);
    }
  }

  function resendPin() {
    const { room, guess } = get();
    const isOpen =
      room?.phase === RoomPhase.Guessing && guess?.roundId === room.round?.id;
    if (guess && isOpen && !guess.isConfirmed) void sendGuess(room, guess);
  }

  async function saveOptions({ code }: RoomDTO) {
    while (unsavedOptions) {
      const options = unsavedOptions;
      const wasSaved = await act(() =>
        container.get("IRoomRepository").setOptions(code, options),
      );
      if (!isStillIn(code)) return;
      if (wasSaved && unsavedOptions !== options) continue;
      unsavedOptions = undefined;
      const { room } = get();
      if (!wasSaved && room && savedOptions) {
        set({ room: { ...room, options: savedOptions } });
      }
    }
  }

  return {
    ...emptyRoom,
    seat: Seat.Unknown,
    clockOffsetMs: 0,
    isRoomBusy: false,
    publicRooms: [],

    async createRoom(fallbackName) {
      const profile = get().confirmProfile(fallbackName);
      if (!profile) return undefined;
      const isSolo = fallbackName !== undefined;
      const created = await attempt(() =>
        container.get("IRoomRepository").createRoom({ profile, isSolo }),
      );
      return created?.code;
    },

    async findKeptSeat() {
      const { lastRoomCode, profile, rememberRoom } = get();
      set({ keptSeat: undefined });
      if (!lastRoomCode) return;
      try {
        const { isMember, players } = await container
          .get("IRoomRepository")
          .previewRoom(lastRoomCode);
        if (!isMember) {
          rememberRoom(undefined);
          return;
        }
        const isAlone = players.length === 1;
        const others = players
          .filter(({ name }) => !isAlone && name !== profile?.name)
          .map(labelPlayer);
        set({ keptSeat: { code: lastRoomCode, others } });
      } catch (error) {
        if (isRefusal(error)) rememberRoom(undefined);
      }
    },

    watchPublicRooms() {
      void findPublicRooms();
      const timer = setInterval(() => void findPublicRooms(), publicRoomsMs);
      return () => clearInterval(timer);
    },

    async enterRoom(code) {
      openCode = code;
      entries += 1;
      const entry = entries;
      clearTimeout(retry);
      if (!isStillIn(code)) emptyTheRoom({ seat: Seat.Unknown });
      try {
        const roomPreview = await container
          .get("IRoomRepository")
          .previewRoom(code);
        if (entry !== entries) return;
        const { room } = get();
        if (room && !roomPreview.isMember && isSeatFree(room)) {
          const isBack = await takeSeatBack(room).catch(() => false);
          if (isBack || entry !== entries) return;
        }
        if (roomPreview.isMember) {
          set({ roomPreview, seat: Seat.Inside });
          openStream(code);
          return;
        }
        emptyTheRoom({ roomPreview, seat: Seat.Outside });
      } catch (error) {
        if (entry !== entries) return;
        if (isRefusal(error)) {
          emptyTheRoom({ seat: Seat.Missing });
          return;
        }
        retryLater(code);
      }
    },

    async joinRoom(code, seat) {
      if (seat) get().saveProfile(seat);
      const profile = seat ?? get().confirmProfile();
      if (!profile) return false;
      const password = get().passwordDraft || undefined;
      const hasJoined = await attempt(async () => {
        await container.get("IRoomRepository").joinRoom(code, {
          profile,
          password,
        });
        if (openCode === code) openStream(code);
        return true;
      });
      return hasJoined ?? false;
    },

    async joinFromHome(code) {
      if (!readProfile(get())) return true;
      const profile = get().confirmProfile();
      if (!profile) return false;
      const canGoOn = await attempt(async () => {
        try {
          await container.get("IRoomRepository").joinRoom(code, { profile });
        } catch (error) {
          if (toErrorCode(error) !== passwordNeededCode) throw error;
        }
        return true;
      });
      return canGoOn ?? false;
    },

    closeRoom() {
      openCode = undefined;
      entries += 1;
      emptyTheRoom({ seat: Seat.Unknown });
    },

    async leaveRoom() {
      const { room } = get();
      get().closeRoom();
      if (!room) return;
      try {
        await container.get("IRoomRepository").leaveRoom(room.code);
      } catch {}
    },

    async setOptions(change) {
      const { room } = get();
      if (!room) return;
      const isSaving = unsavedOptions !== undefined;
      unsavedOptions = { ...room.options, ...change };
      set({ room: { ...room, options: unsavedOptions } });
      if (!isSaving) await saveOptions(room);
    },

    async setSettings(change) {
      await act(({ code }) =>
        container.get("IRoomRepository").setSettings(code, change),
      );
    },

    async sendMessage(text) {
      const { room } = get();
      if (!room) return;
      set({ chatDraft: "" });
      const wasSent = await act(({ code }) =>
        container.get("IRoomRepository").sendMessage(code, text),
      );
      const hasNewDraft = get().chatDraft !== "";
      if (wasSent || hasNewDraft || !isStillIn(room.code)) return;
      set({ chatDraft: text });
    },

    async startMatch() {
      await act(({ code }) =>
        container.get("IRoomRepository").startMatch(code),
      );
    },

    async advance() {
      await act(({ code, phase }) =>
        container.get("IRoomRepository").advance(code, phase),
      );
    },

    async placePin({ lat, lng }) {
      const { room, guess } = get();
      if (!room?.round || guess?.isConfirmed) return;
      const roundId = room.round.id;
      await sendGuess(room, { lat, lng, roundId, isConfirmed: false });
    },

    async confirmGuess() {
      const { room, guess } = get();
      if (!room || !guess || guess.isConfirmed) return;
      await sendGuess(room, { ...guess, isConfirmed: true });
    },

    async reportVideo(roundId, status) {
      const { room } = get();
      if (!room) return;
      try {
        await container
          .get("IRoomRepository")
          .reportVideo(room.code, { roundId, status });
      } catch {}
    },

    writeDraft: (chatDraft) => set({ chatDraft }),
    writeCode: (codeDraft) => set({ codeDraft }),
    writePassword: (passwordDraft) => set({ passwordDraft }),

    openMap: () => set({ isMapOpen: canGuess(get()) }),
    closeMap: () => set({ isMapOpen: false }),
    toggleMap: () => set({ isMapOpen: !get().isMapOpen && canGuess(get()) }),
    setChatOpen: (isChatOpen) => set({ isChatOpen }),

    readMessages() {
      const last = get().room?.messages.at(-1);
      if (last) set({ readMessageId: last.id });
    },

    dismissRoomError: () => set({ roomError: undefined }),
  };
};

export function hasUnreadMessage(
  { messages, meId }: RoomDTO,
  readMessageId: number,
) {
  return messages.some(
    ({ id, kind, playerId }) =>
      kind === MessageKind.Text && playerId !== meId && id > readMessageId,
  );
}

function canGuess({ room, guess }: Pick<RoomService, "room" | "guess">) {
  return room?.phase === RoomPhase.Guessing && !guess?.isConfirmed;
}

function isSeatFree({ phase }: RoomDTO) {
  return phase === RoomPhase.Lobby;
}

function isRefusal(error: unknown) {
  if (!(error instanceof ApiError)) return false;
  return error.statusCode < 500 && error.statusCode !== tooManyRequests;
}

function toErrorCode(error: unknown) {
  return error instanceof ApiError ? error.message : offlineCode;
}
