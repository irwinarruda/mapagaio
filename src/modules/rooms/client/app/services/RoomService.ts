import { AnalyticsEvent } from "~/client/shared/app/gateways/IAnalyticsGateway";
import { container } from "~/client/shared/container";
import { ApiError } from "~/client/shared/error/ApiError";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import { RoomTask } from "~/modules/rooms/client/app/entities/RoomTask";
import { Seat } from "~/modules/rooms/client/app/entities/Seat";
import { TurnstileStatus } from "~/modules/rooms/client/app/gateways/ITurnstileGateway";
import { findMe, labelPlayer } from "~/modules/rooms/client/app/utils/players";
import { readProfile } from "~/modules/rooms/client/app/utils/readProfile";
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
import { TurnstileAction } from "~/shared/contracts/http/turnstile";

export type PinnedGuess = Coordinates & {
  roundId: number;
  isConfirmed: boolean;
};

export type KeptSeat = {
  code: string;
  others: string[];
};

export type RunningTask = {
  kind: RoomTask;
  target?: string;
};

type OpenPage = (code: string) => Promise<void>;

export type RoomService = {
  seat: Seat;
  room?: RoomDTO;
  roomPreview?: RoomPreviewResponseDTO;
  clockOffsetMs: number;
  isConnectionLost: boolean;
  isRoomBusy: boolean;
  runningTask?: RunningTask;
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
  prepareEntry(): void;
  createRoom(
    fallbackName?: string,
    openPage?: OpenPage,
  ): Promise<string | undefined>;
  findKeptSeat(): Promise<void>;
  giveUpKeptSeat(): Promise<void>;
  enterRoom(code: string): Promise<void>;
  watchPublicRooms(): () => void;
  joinRoom(code: string, seat?: Profile): Promise<boolean>;
  joinFromHome(
    code: string,
    openPage?: OpenPage,
    kind?: RoomTask,
  ): Promise<boolean>;
  closeRoom(): void;
  leaveRoom(): Promise<void>;
  setOptions(change: Partial<MatchOptions>): Promise<void>;
  setSettings(change: RoomSettingsChange): Promise<void>;
  sendMessage(text: string): Promise<void>;
  startMatch(): Promise<void>;
  advance(): Promise<void>;
  placePin(pin: Coordinates): Promise<void>;
  confirmGuess(): Promise<void>;
  reportVideo(roundId: number, status: VideoStatus): Promise<void>;
  writeDraft(text: string): void;
  writeCode(code: string): void;
  writePassword(password: string): void;
  openMap(): void;
  closeMap(): void;
  toggleMap(): void;
  setChatOpen(isChatOpen: boolean): void;
  readMessages(): void;
  dismissRoomError(): void;
};

type RoomConnection = {
  openCode?: string;
  seatedCode?: string;
  entries: number;
  running: number;
  savedOptions?: MatchOptions;
  unsavedOptions?: MatchOptions;
  retry?: ReturnType<typeof setTimeout>;
  pinRetry?: ReturnType<typeof setTimeout>;
  closeStream?(): void;
};

const RetryMs = 3_000;
const PublicRoomsMs = 10_000;
const OfflineCode = "offline";
const LostSeatCode = "not-a-player";
const PasswordNeededCode = "password-needed";
const CaptchaFailedCode = "captcha-failed";
const TooManyRequests = 429;
const EmptyRoom = {
  room: undefined,
  roomPreview: undefined,
  guess: undefined,
  readMessageId: 0,
  chatDraft: "",
  codeDraft: "",
  passwordDraft: "",
  isMapOpen: false,
  isChatOpen: false,
  isConnectionLost: false,
  roomError: undefined,
};

export const createRoomService: ServiceCreator<RoomService> = (set, get) => {
  const connection: RoomConnection = { entries: 0, running: 0 };

  return {
    ...EmptyRoom,
    seat: Seat.Unknown,
    clockOffsetMs: 0,
    isRoomBusy: false,
    runningTask: undefined,
    publicRooms: [],
    prepareEntry() {
      const turnstileGateway = container.get("ITurnstileGateway");
      turnstileGateway.preload();
    },
    async createRoom(fallbackName, openPage) {
      const { confirmProfile } = get();
      const profile = confirmProfile(fallbackName);
      if (!profile) return undefined;
      const isSolo = fallbackName !== undefined;
      const roomRepository = container.get("IRoomRepository");
      const kind = isSolo ? RoomTask.PlaySolo : RoomTask.Create;
      return _runTask(set, connection, { kind }, async () => {
        const turnstile = await _requestTurnstile(TurnstileAction.CreateRoom);
        if (turnstile.status === TurnstileStatus.Cancelled) return undefined;
        const { code } = await roomRepository.createRoom({
          profile,
          isSolo,
          turnstileToken: turnstile.token,
        });
        const analyticsGateway = container.get("IAnalyticsGateway");
        analyticsGateway.capture(AnalyticsEvent.RoomCreated, {
          is_solo: isSolo,
        });
        connection.seatedCode = code;
        if (openPage) await openPage(code);
        return code;
      });
    },
    async findKeptSeat() {
      const { lastRoomCode, profile, rememberRoom } = get();
      set({ keptSeat: undefined });
      if (!lastRoomCode) return;
      try {
        const roomRepository = container.get("IRoomRepository");
        const { isMember, players } =
          await roomRepository.previewRoom(lastRoomCode);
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
        if (_isRefusal(error)) rememberRoom(undefined);
      }
    },
    async giveUpKeptSeat() {
      const { keptSeat, rememberRoom } = get();
      if (!keptSeat) return;
      const roomRepository = container.get("IRoomRepository");
      const task = { kind: RoomTask.GiveUpSeat };
      const isGone = await _runTask(set, connection, task, async () => {
        try {
          await roomRepository.giveUpSeat(keptSeat.code);
        } catch (error) {
          if (!_isRefusal(error)) throw error;
        }
        return true;
      });
      if (!isGone) return;
      set({ keptSeat: undefined });
      const { lastRoomCode } = get();
      if (lastRoomCode === keptSeat.code) rememberRoom(undefined);
    },
    watchPublicRooms() {
      void _findPublicRooms(set);
      const timer = setInterval(
        () => void _findPublicRooms(set),
        PublicRoomsMs,
      );
      return () => clearInterval(timer);
    },
    async enterRoom(code) {
      connection.openCode = code;
      connection.entries += 1;
      const entry = connection.entries;
      const isJustSeated = connection.seatedCode === code;
      connection.seatedCode = undefined;
      clearTimeout(connection.retry);
      if (!_isStillIn(get, code)) {
        _emptyTheRoom(set, get, connection, { seat: Seat.Asking });
      }
      if (isJustSeated) {
        set({ seat: Seat.Inside });
        _openStream(set, get, connection, code);
        return;
      }
      try {
        const roomRepository = container.get("IRoomRepository");
        const roomPreview = await roomRepository.previewRoom(code);
        if (entry !== connection.entries) return;
        const { room } = get();
        if (room && !roomPreview.isMember && _isSeatFree(room)) {
          const isBack = await _takeSeatBack(set, get, connection, room).catch(
            () => false,
          );
          if (isBack || entry !== connection.entries) return;
        }
        if (roomPreview.isMember) {
          set({ roomPreview, seat: Seat.Inside });
          _openStream(set, get, connection, code);
          return;
        }
        _emptyTheRoom(set, get, connection, {
          roomPreview,
          seat: Seat.Outside,
        });
      } catch (error) {
        if (entry !== connection.entries) return;
        if (_isRefusal(error)) {
          _emptyTheRoom(set, get, connection, { seat: Seat.Missing });
          return;
        }
        _retryLater(set, get, connection, code);
      }
    },
    async joinRoom(code, seat) {
      const { confirmProfile, saveProfile, passwordDraft } = get();
      if (seat) saveProfile(seat);
      const profile = seat ?? confirmProfile();
      if (!profile) return false;
      const password = passwordDraft || undefined;
      const roomRepository = container.get("IRoomRepository");
      const task = { kind: RoomTask.Join, target: seat?.name };
      const hasJoined = await _runTask(set, connection, task, async () => {
        const turnstile = await _requestTurnstile(TurnstileAction.JoinRoom);
        if (turnstile.status === TurnstileStatus.Cancelled) return false;
        await roomRepository.joinRoom(code, {
          profile,
          password,
          turnstileToken: turnstile.token,
        });
        _noteJoin();
        if (connection.openCode === code) {
          set({ seat: Seat.Inside });
          _openStream(set, get, connection, code);
        }
        return true;
      });
      return hasJoined ?? false;
    },
    async joinFromHome(code, openPage, kind = RoomTask.Join) {
      const { confirmProfile } = get();
      const profile = readProfile(get()) && confirmProfile();
      const roomRepository = container.get("IRoomRepository");
      const task = { kind, target: code };
      const canGoOn = await _runTask(set, connection, task, async () => {
        if (!profile) {
          if (openPage) await openPage(code);
          return true;
        }
        const turnstile = await _requestTurnstile(TurnstileAction.JoinRoom);
        if (turnstile.status === TurnstileStatus.Cancelled) return false;
        try {
          await roomRepository.joinRoom(code, {
            profile,
            turnstileToken: turnstile.token,
          });
          _noteJoin();
          connection.seatedCode = code;
        } catch (error) {
          if (_toErrorCode(error) !== PasswordNeededCode) throw error;
        }
        if (openPage) await openPage(code);
        return true;
      });
      return canGoOn ?? false;
    },
    closeRoom() {
      connection.openCode = undefined;
      connection.entries += 1;
      _emptyTheRoom(set, get, connection, { seat: Seat.Unknown });
    },
    async leaveRoom() {
      const { room, closeRoom } = get();
      closeRoom();
      if (!room) return;
      try {
        const roomRepository = container.get("IRoomRepository");
        await roomRepository.leaveRoom(room.code);
      } catch {}
    },
    async setOptions(change) {
      const { room } = get();
      if (!room) return;
      const isSaving = connection.unsavedOptions !== undefined;
      const options = { ...room.options, ...change };
      connection.unsavedOptions = options;
      set({ room: { ...room, options } });
      if (!isSaving) await _saveOptions(set, get, connection, room);
    },
    async setSettings(change) {
      const roomRepository = container.get("IRoomRepository");
      await _act(set, get, connection, ({ code }) =>
        roomRepository.setSettings(code, change),
      );
    },
    async sendMessage(text) {
      const { room } = get();
      if (!room) return;
      set({ chatDraft: "" });
      const roomRepository = container.get("IRoomRepository");
      const wasSent = await _act(set, get, connection, ({ code }) =>
        roomRepository.sendMessage(code, text),
      );
      const { chatDraft } = get();
      const hasNewDraft = chatDraft !== "";
      if (wasSent || hasNewDraft || !_isStillIn(get, room.code)) return;
      set({ chatDraft: text });
    },
    async startMatch() {
      const roomRepository = container.get("IRoomRepository");
      await _act(set, get, connection, ({ code }) =>
        roomRepository.startMatch(code),
      );
    },
    async advance() {
      const roomRepository = container.get("IRoomRepository");
      await _act(set, get, connection, ({ code, phase }) =>
        roomRepository.advance(code, phase),
      );
    },
    async placePin({ lat, lng }) {
      const { room, guess } = get();
      if (!room?.round || guess?.isConfirmed) return;
      const pin = { lat, lng, roundId: room.round.id, isConfirmed: false };
      await _sendGuess(set, get, connection, room, pin);
    },
    async confirmGuess() {
      const { room, guess } = get();
      if (!room || !guess || guess.isConfirmed) return;
      const confirmed = { ...guess, isConfirmed: true };
      const wasSent = await _sendGuess(set, get, connection, room, confirmed);
      if (!wasSent) return;
      const analyticsGateway = container.get("IAnalyticsGateway");
      analyticsGateway.capture(AnalyticsEvent.GuessConfirmed, {
        is_solo: room.isSolo,
        round_number: room.roundNumber,
      });
    },
    async reportVideo(roundId, status) {
      const { room } = get();
      if (!room) return;
      try {
        const roomRepository = container.get("IRoomRepository");
        await roomRepository.reportVideo(room.code, { roundId, status });
      } catch {}
    },
    writeDraft(chatDraft) {
      set({ chatDraft });
    },
    writeCode(codeDraft) {
      set({ codeDraft });
    },
    writePassword(passwordDraft) {
      set({ passwordDraft });
    },
    openMap() {
      set({ isMapOpen: _canGuess(get()) });
    },
    closeMap() {
      set({ isMapOpen: false });
    },
    toggleMap() {
      const { isMapOpen } = get();
      set({ isMapOpen: !isMapOpen && _canGuess(get()) });
    },
    setChatOpen(isChatOpen) {
      set({ isChatOpen });
    },
    readMessages() {
      const { room } = get();
      const last = room?.messages.at(-1);
      if (last) set({ readMessageId: last.id });
    },
    dismissRoomError() {
      set({ roomError: undefined });
    },
  };
};

export function isRoomOpening({
  runningTask,
  seat,
  room,
}: Pick<RoomService, "runningTask" | "seat" | "room">) {
  const isEntering = seat === Seat.Asking || seat === Seat.Inside;
  return runningTask !== undefined || (isEntering && !room);
}

export function hasUnreadMessage(
  { messages, meId }: RoomDTO,
  readMessageId: number,
) {
  return messages.some(
    ({ id, kind, playerId }) =>
      kind === MessageKind.Text && playerId !== meId && id > readMessageId,
  );
}

function _stopStream(connection: RoomConnection) {
  const { retry, closeStream } = connection;
  clearTimeout(retry);
  if (closeStream) closeStream();
  connection.closeStream = undefined;
}

function _emptyTheRoom(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  change: Pick<RoomService, "seat" | "roomPreview">,
) {
  const { silenceGame } = get();
  silenceGame();
  _stopStream(connection);
  clearTimeout(connection.pinRetry);
  connection.savedOptions = undefined;
  connection.unsavedOptions = undefined;
  set({ ...EmptyRoom, ...change });
}

function _isStillIn(get: () => AppServices, code: string) {
  const { room } = get();
  return room?.code === code;
}

function _openStream(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  code: string,
) {
  connection.entries += 1;
  _stopStream(connection);
  const roomStreamGateway = container.get("IRoomStreamGateway");
  connection.closeStream = roomStreamGateway.open(code, {
    onRoom(room) {
      _receiveRoom(set, get, connection, room);
    },
    onInterrupted() {
      set({ isConnectionLost: true });
    },
    onRefused() {
      _retryLater(set, get, connection, code);
    },
    onWake() {
      const { enterRoom } = get();
      void enterRoom(code);
    },
  });
}

function _retryLater(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  code: string,
) {
  set({ isConnectionLost: true });
  clearTimeout(connection.retry);
  connection.retry = setTimeout(() => {
    const { enterRoom } = get();
    void enterRoom(code);
  }, RetryMs);
}

function _receiveRoom(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  room: RoomDTO,
) {
  const { guess, isMapOpen, isChatOpen, room: before } = get();
  const { rememberRoom, followMatch } = get();
  const { round } = room;
  const mine = round?.myGuess;
  let nextGuess = guess?.roundId === round?.id ? guess : undefined;
  if (round && mine && (!nextGuess || mine.isConfirmed)) {
    nextGuess = { ...mine, roundId: round.id };
  }
  const isRevealing =
    room.phase === RoomPhase.Reveal && before?.phase !== RoomPhase.Reveal;
  connection.savedOptions = room.options;
  rememberRoom(room.code);
  set({
    room: { ...room, options: connection.unsavedOptions ?? room.options },
    guess: nextGuess,
    isMapOpen: isMapOpen && _canGuess({ room, guess: nextGuess }),
    isChatOpen: isChatOpen && !isRevealing,
    seat: Seat.Inside,
    isConnectionLost: false,
    clockOffsetMs: room.serverNow - Date.now(),
  });
  followMatch(before?.phase);
}

async function _requestTurnstile(action: TurnstileAction) {
  const turnstileGateway = container.get("ITurnstileGateway");
  const result = await turnstileGateway.getToken(action);
  if (result.status === TurnstileStatus.Failed) {
    throw new ApiError(CaptchaFailedCode, 403);
  }
  return result;
}

function _noteJoin() {
  const analyticsGateway = container.get("IAnalyticsGateway");
  analyticsGateway.capture(AnalyticsEvent.RoomJoined);
}

async function _attempt<Result>(
  set: SetOwn<RoomService>,
  connection: RoomConnection,
  action: () => Promise<Result>,
) {
  try {
    connection.running += 1;
    set({ isRoomBusy: true, roomError: undefined });
    return await action();
  } catch (error) {
    set({ roomError: _toErrorCode(error) });
    return undefined;
  } finally {
    connection.running -= 1;
    set({ isRoomBusy: connection.running > 0 });
  }
}

async function _runTask<Result>(
  set: SetOwn<RoomService>,
  connection: RoomConnection,
  runningTask: RunningTask,
  action: () => Promise<Result>,
) {
  try {
    set({ runningTask });
    return await _attempt(set, connection, action);
  } finally {
    set({ runningTask: undefined });
  }
}

async function _findPublicRooms(set: SetOwn<RoomService>) {
  try {
    const roomRepository = container.get("IRoomRepository");
    const { rooms } = await roomRepository.listRooms();
    set({ publicRooms: rooms });
  } catch {
    set({ publicRooms: [] });
  }
}

async function _takeSeatBack(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  room: RoomDTO,
) {
  const me = findMe(room);
  if (!me) return false;
  const { code } = room;
  const { name, emoji } = me;
  const roomRepository = container.get("IRoomRepository");
  await roomRepository.joinRoom(code, { profile: { name, emoji } });
  if (connection.openCode === code) _openStream(set, get, connection, code);
  return true;
}

async function _act(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  action: (room: RoomDTO) => Promise<void>,
) {
  const { room } = get();
  if (!room) return false;
  const wasDone = await _attempt(set, connection, async () => {
    try {
      await action(room);
    } catch (error) {
      const hasLostSeat =
        _toErrorCode(error) === LostSeatCode && _isSeatFree(room);
      if (!hasLostSeat) throw error;
      const isBack = await _takeSeatBack(set, get, connection, room);
      if (!isBack) throw error;
      await action(room);
    }
    return true;
  });
  return wasDone ?? false;
}

async function _sendGuess(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  { code }: RoomDTO,
  guess: PinnedGuess,
) {
  const { guess: previous, isMapOpen } = get();
  clearTimeout(connection.pinRetry);
  set({ guess, isMapOpen: isMapOpen && !guess.isConfirmed });
  const roomRepository = container.get("IRoomRepository");
  const wasSent = await _act(set, get, connection, () =>
    roomRepository.placeGuess(code, guess),
  );
  if (wasSent || !_isStillIn(get, code)) return wasSent;
  if (guess.isConfirmed) set({ guess: previous });
  const { roomError } = get();
  if (roomError === OfflineCode) {
    connection.pinRetry = setTimeout(
      () => _resendPin(set, get, connection),
      RetryMs,
    );
  }
  return false;
}

function _resendPin(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
) {
  const { room, guess } = get();
  const isOpen =
    room?.phase === RoomPhase.Guessing && guess?.roundId === room.round?.id;
  if (guess && isOpen && !guess.isConfirmed) {
    void _sendGuess(set, get, connection, room, guess);
  }
}

async function _saveOptions(
  set: SetOwn<RoomService>,
  get: () => AppServices,
  connection: RoomConnection,
  { code }: RoomDTO,
) {
  const roomRepository = container.get("IRoomRepository");
  while (connection.unsavedOptions) {
    const options = connection.unsavedOptions;
    const wasSaved = await _act(set, get, connection, () =>
      roomRepository.setOptions(code, options),
    );
    if (!_isStillIn(get, code)) return;
    if (wasSaved && connection.unsavedOptions !== options) continue;
    connection.unsavedOptions = undefined;
    const { savedOptions } = connection;
    const { room } = get();
    if (!wasSaved && room && savedOptions) {
      set({ room: { ...room, options: savedOptions } });
    }
  }
}

function _canGuess({ room, guess }: Pick<RoomService, "room" | "guess">) {
  return room?.phase === RoomPhase.Guessing && !guess?.isConfirmed;
}

function _isSeatFree({ phase }: RoomDTO) {
  return phase === RoomPhase.Lobby;
}

function _isRefusal(error: unknown) {
  if (!(error instanceof ApiError)) return false;
  return error.statusCode < 500 && error.statusCode !== TooManyRequests;
}

function _toErrorCode(error: unknown) {
  return error instanceof ApiError ? error.message : OfflineCode;
}
