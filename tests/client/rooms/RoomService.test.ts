import { container } from "~/client/shared/container";
import { ApiError } from "~/client/shared/error/ApiError";
import { RoomTask } from "~/modules/rooms/client/app/entities/RoomTask";
import { Seat } from "~/modules/rooms/client/app/entities/Seat";
import {
  type ITurnstileGateway,
  TurnstileStatus,
} from "~/modules/rooms/client/app/gateways/ITurnstileGateway";
import { createGameSoundService } from "~/modules/rooms/client/app/services/GameSoundService";
import { createPlayerService } from "~/modules/rooms/client/app/services/PlayerService";
import {
  createRoomService,
  isRoomOpening,
} from "~/modules/rooms/client/app/services/RoomService";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import { TurnstileAction } from "~/shared/contracts/http/turnstile";
import {
  createGameSounds,
  createRoomDTO,
  createRoomRepository,
  ManualRoomStream,
  openRound,
} from "~/tests/support/client-rooms";
import { createServiceStore } from "~/tests/support/create-service-store";

async function openRoom(
  change: Parameters<typeof createRoomRepository>[0] = {},
  turnstile?: ITurnstileGateway,
) {
  let tokenCount = 0;
  const repository = createRoomRepository(change);
  const stream = new ManualRoomStream();
  const gateway: ITurnstileGateway = turnstile ?? {
    preload: vi.fn(),
    getToken: vi.fn(async (action) => {
      tokenCount += 1;
      return {
        status: TurnstileStatus.Ready,
        token: `${action}-${tokenCount}`,
      };
    }),
  };
  const analytics = {
    start: vi.fn(),
    viewPage: vi.fn(),
    capture: vi.fn(),
    captureError: vi.fn(),
  };
  container.register("IAnalyticsGateway", analytics);
  container.register("IRoomRepository", repository);
  container.register("IRoomStreamGateway", stream);
  container.register("ITurnstileGateway", gateway);
  container.register("IPlayerGateway", {
    load: () => ({
      isMuted: false,
      volume: 100,
      soloBest: 0,
      hasSoundEffects: true,
    }),
    save: vi.fn(),
  });
  container.register("IGameSoundGateway", createGameSounds());
  const store = createServiceStore(
    createPlayerService,
    createRoomService,
    createGameSoundService,
  );
  await store.getState().enterRoom("ABCDE");
  return { analytics, repository, store, stream, turnstile: gateway };
}

function guessing(change = {}) {
  return createRoomDTO({
    phase: RoomPhase.Guessing,
    round: openRound,
    ...change,
  });
}

test("a pin shows at once and is sent before it is confirmed", async () => {
  const { repository, store, stream } = await openRoom();
  stream.handlers?.onRoom(guessing());
  const pin = { lat: -8, lng: -35 };
  const placing = store.getState().placePin(pin);
  expect(store.getState().guess).toMatchObject({ ...pin, isConfirmed: false });
  await placing;
  await store.getState().confirmGuess();
  expect(repository.placeGuess).toHaveBeenLastCalledWith("ABCDE", {
    ...pin,
    roundId: openRound.id,
    isConfirmed: true,
  });
  await store.getState().placePin({ lat: 1, lng: 1 });
  expect(store.getState().guess).toMatchObject(pin);
});

test("a confirmation that fails can be tried again", async () => {
  const { store, stream } = await openRoom({
    placeGuess: vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new TypeError("offline")),
  });
  stream.handlers?.onRoom(guessing());
  await store.getState().placePin({ lat: 1, lng: 2 });
  await store.getState().confirmGuess();
  expect(store.getState().guess?.isConfirmed).toBe(false);
  expect(store.getState().roomError).toBe("offline");
});

test("a pin placed while offline is sent again until it arrives", async () => {
  vi.useFakeTimers();
  const { repository, store, stream } = await openRoom({
    placeGuess: vi
      .fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValue(undefined),
  });
  stream.handlers?.onRoom(guessing());
  const pin = { lat: 1, lng: 2 };
  await store.getState().placePin(pin);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(repository.placeGuess).toHaveBeenCalledTimes(3);
  expect(repository.placeGuess).toHaveBeenLastCalledWith(
    "ABCDE",
    expect.objectContaining({ ...pin, isConfirmed: false }),
  );
  expect(store.getState().roomError).toBeUndefined();
  vi.useRealTimers();
});

test("a new round forgets the last pin, and a reload brings it back", async () => {
  const { store, stream } = await openRoom();
  stream.handlers?.onRoom(guessing());
  await store.getState().placePin({ lat: 1, lng: 2 });
  stream.handlers?.onRoom(guessing({ round: { ...openRound, id: 8 } }));
  expect(store.getState().guess).toBeUndefined();
  const myGuess = { lat: 3, lng: 4, isConfirmed: false };
  stream.handlers?.onRoom(guessing({ round: { ...openRound, myGuess } }));
  expect(store.getState().guess).toMatchObject(myGuess);
});

test("options go back when the server refuses them", async () => {
  const { store, stream } = await openRoom({
    setOptions: vi.fn().mockRejectedValue(new ApiError("host-only", 400)),
  });
  stream.handlers?.onRoom(createRoomDTO());
  await store.getState().setOptions({ rounds: 10 });
  expect(store.getState().room?.options.rounds).toBe(5);
  expect(store.getState().roomError).toBe("host-only");
});

test("a quick second change survives the answer to the first", async () => {
  const answers: (() => void)[] = [];
  const { repository, store, stream } = await openRoom({
    setOptions: vi.fn(
      () => new Promise<void>((resolve) => answers.push(resolve)),
    ),
  });
  const { options } = createRoomDTO();
  stream.handlers?.onRoom(createRoomDTO());
  const saving = store.getState().setOptions({ rounds: 10 });
  void store.getState().setOptions({ seconds: 30 });
  stream.handlers?.onRoom(
    createRoomDTO({ options: { ...options, rounds: 10 } }),
  );
  expect(store.getState().room?.options).toMatchObject({
    rounds: 10,
    seconds: 30,
  });
  answers.shift()?.();
  await vi.waitFor(() => expect(answers).toHaveLength(1));
  answers.shift()?.();
  await saving;
  expect(repository.setOptions).toHaveBeenCalledTimes(2);
  expect(repository.setOptions).toHaveBeenLastCalledWith(
    "ABCDE",
    expect.objectContaining({ rounds: 10, seconds: 30 }),
  );
});

test("a room that is gone says so, and a dead server is tried again", async () => {
  vi.useFakeTimers();
  const { repository, store, stream } = await openRoom();
  stream.handlers?.onRoom(createRoomDTO());
  vi.mocked(repository.previewRoom).mockRejectedValueOnce(
    new TypeError("offline"),
  );
  stream.handlers?.onRefused();
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.getState().isConnectionLost).toBe(true);
  expect(store.getState().seat).toBe(Seat.Inside);
  vi.mocked(repository.previewRoom).mockRejectedValueOnce(
    new ApiError("room-not-found", 404),
  );
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.getState().seat).toBe(Seat.Missing);
  vi.useRealTimers();
});

test("leaving closes the stream and drops an answer that comes late", async () => {
  const { store, stream } = await openRoom();
  stream.handlers?.onRoom(createRoomDTO());
  await store.getState().leaveRoom();
  expect(stream.isClosed).toBe(true);
  const entering = store.getState().enterRoom("ABCDE");
  store.getState().closeRoom();
  await entering;
  expect(store.getState().seat).toBe(Seat.Unknown);
});

const lost = new ApiError("not-a-player", 403);
const outside = {
  isMember: false,
  asksPassword: false,
  isPlaying: true,
  players: [],
};

test("nothing left to send in one room reaches the next one", async () => {
  vi.useFakeTimers();
  const { repository, store, stream } = await openRoom({
    placeGuess: vi.fn().mockRejectedValue(new TypeError("offline")),
    setOptions: vi.fn(() => new Promise<void>(() => {})),
  });
  stream.handlers?.onRoom(guessing());
  await store.getState().placePin({ lat: 1, lng: 2 });
  void store.getState().setOptions({ rounds: 10 });
  await store.getState().enterRoom("FGHJK");
  stream.handlers?.onRoom(guessing({ code: "FGHJK" }));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(repository.placeGuess).toHaveBeenCalledOnce();
  expect(store.getState().room?.options.rounds).toBe(5);
  await store.getState().placePin({ lat: 3, lng: 4 });
  store.getState().closeRoom();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(repository.placeGuess).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});

test("a confirmation that fails after the room changed leaves the new pin alone", async () => {
  let refuse: (error: Error) => void = () => {};
  const { store, stream } = await openRoom({
    placeGuess: vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockReturnValueOnce(
        new Promise((_resolve, reject) => {
          refuse = reject;
        }),
      ),
  });
  stream.handlers?.onRoom(guessing());
  await store.getState().placePin({ lat: 1, lng: 2 });
  const confirming = store.getState().confirmGuess();
  await store.getState().enterRoom("FGHJK");
  refuse(new ApiError("round-over", 400));
  await confirming;
  expect(store.getState().guess).toBeUndefined();
});

test("only the latest try to enter counts, and a lost seat closes the stream", async () => {
  const { repository, store, stream } = await openRoom();
  stream.handlers?.onRoom(guessing());
  let answer: (preview: typeof outside) => void = () => {};
  vi.mocked(repository.previewRoom).mockReturnValueOnce(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  const slow = store.getState().enterRoom("ABCDE");
  await store.getState().enterRoom("ABCDE");
  answer(outside);
  await slow;
  expect(store.getState().seat).toBe(Seat.Inside);
  expect(stream.isClosed).toBe(false);

  vi.mocked(repository.previewRoom).mockResolvedValueOnce(outside);
  await store.getState().enterRoom("ABCDE");
  expect(stream.isClosed).toBe(true);
  expect(store.getState()).toMatchObject({
    seat: Seat.Outside,
    room: undefined,
    isConnectionLost: false,
  });
});

test("options that were being saved when the seat was lost do not come back with it", async () => {
  let refuse: (error: Error) => void = () => {};
  const { repository, store, stream } = await openRoom({
    setOptions: vi.fn().mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    ),
  });
  stream.handlers?.onRoom(guessing());
  const saving = store.getState().setOptions({ rounds: 10 });
  vi.mocked(repository.previewRoom).mockResolvedValueOnce(outside);
  await store.getState().enterRoom("ABCDE");
  refuse(lost);
  await saving;
  await store.getState().joinRoom("ABCDE", { name: "Irene", emoji: "🦜" });
  stream.handlers?.onRoom(createRoomDTO());
  expect(store.getState().room?.options.rounds).toBe(5);
  await store.getState().setOptions({ rounds: 3 });
  expect(repository.setOptions).toHaveBeenCalledTimes(2);
});

test("the room is busy until the last of its requests is answered", async () => {
  const answers: (() => void)[] = [];
  const { store, stream } = await openRoom({
    startMatch: vi.fn(
      () => new Promise<void>((resolve) => answers.push(resolve)),
    ),
  });
  stream.handlers?.onRoom(createRoomDTO());
  const starting = store.getState().startMatch();
  await store.getState().setSettings({ hasChat: false });
  expect(store.getState().isRoomBusy).toBe(true);
  answers.shift()?.();
  await starting;
  expect(store.getState().isRoomBusy).toBe(false);
});

test("a message that fails goes back to the box, unless another was begun", async () => {
  const { store, stream } = await openRoom({
    sendMessage: vi.fn().mockRejectedValue(new TypeError("offline")),
  });
  stream.handlers?.onRoom(createRoomDTO());
  store.getState().writeDraft("Oi");
  await store.getState().sendMessage("Oi");
  expect(store.getState().chatDraft).toBe("Oi");
  const sending = store.getState().sendMessage("Oi");
  expect(store.getState().chatDraft).toBe("");
  store.getState().writeDraft("Tudo bem?");
  await sending;
  expect(store.getState().chatDraft).toBe("Tudo bem?");
});

test("a change made after the lobby gave the seat away takes it back and goes through", async () => {
  const { repository, store, stream } = await openRoom({
    setOptions: vi
      .fn()
      .mockRejectedValueOnce(lost)
      .mockResolvedValue(undefined),
  });
  stream.handlers?.onRoom(createRoomDTO());
  await store.getState().setOptions({ rounds: 10 });
  expect(repository.joinRoom).toHaveBeenCalledWith("ABCDE", {
    profile: { name: "Irene", emoji: "🦜" },
  });
  expect(repository.setOptions).toHaveBeenCalledTimes(2);
  expect(store.getState().room?.options.rounds).toBe(10);
  expect(store.getState().roomError).toBeUndefined();
});

test("a seat another browser took during a match is not taken back by itself", async () => {
  const { repository, store, stream } = await openRoom({
    placeGuess: vi.fn().mockRejectedValue(lost),
  });
  stream.handlers?.onRoom(guessing());
  await store.getState().placePin({ lat: 1, lng: 2 });
  expect(repository.joinRoom).not.toHaveBeenCalled();
  expect(store.getState().roomError).toBe("not-a-player");
});

test("only a better solo result replaces the best one", async () => {
  const { store } = await openRoom();
  store.getState().saveSoloResult(0.6);
  store.getState().saveSoloResult(0.4);
  expect(store.getState().soloBest).toBe(0.6);
});

test("creating and joining request fresh single-use Turnstile tokens, while waking in the lobby does not", async () => {
  const { repository, store, stream, turnstile } = await openRoom({
    joinRoom: vi
      .fn()
      .mockRejectedValueOnce(new ApiError("wrong-password", 400))
      .mockResolvedValue(undefined),
    setOptions: vi
      .fn()
      .mockRejectedValueOnce(lost)
      .mockResolvedValue(undefined),
  });
  store.getState().loadPlayer();
  store.getState().writeName("Irene");

  await store.getState().createRoom();
  await store.getState().createRoom("you");
  expect(repository.createRoom).toHaveBeenNthCalledWith(1, {
    profile: { name: "Irene", emoji: expect.any(String) },
    isSolo: false,
    turnstileToken: `${TurnstileAction.CreateRoom}-1`,
  });
  expect(repository.createRoom).toHaveBeenNthCalledWith(2, {
    profile: { name: "Irene", emoji: expect.any(String) },
    isSolo: true,
    turnstileToken: `${TurnstileAction.CreateRoom}-2`,
  });

  await store.getState().joinRoom("ABCDE");
  await store.getState().joinRoom("ABCDE");
  expect(repository.joinRoom).toHaveBeenNthCalledWith(1, "ABCDE", {
    profile: { name: "Irene", emoji: expect.any(String) },
    password: undefined,
    turnstileToken: `${TurnstileAction.JoinRoom}-3`,
  });
  expect(repository.joinRoom).toHaveBeenNthCalledWith(2, "ABCDE", {
    profile: { name: "Irene", emoji: expect.any(String) },
    password: undefined,
    turnstileToken: `${TurnstileAction.JoinRoom}-4`,
  });

  const callsBeforeWake = (turnstile.getToken as ReturnType<typeof vi.fn>).mock
    .calls.length;
  stream.handlers?.onRoom(createRoomDTO());
  await store.getState().setOptions({ rounds: 10 });
  expect(
    (turnstile.getToken as ReturnType<typeof vi.fn>).mock.calls.length,
  ).toBe(callsBeforeWake);
});

test("Turnstile failure reports captcha-failed and cancellation stops quietly", async () => {
  const { repository, store } = await openRoom(
    {},
    {
      preload: vi.fn(),
      getToken: vi
        .fn()
        .mockResolvedValueOnce({ status: TurnstileStatus.Failed })
        .mockResolvedValueOnce({ status: TurnstileStatus.Cancelled }),
    },
  );
  store.getState().loadPlayer();
  store.getState().writeName("Irene");

  expect(await store.getState().createRoom()).toBeUndefined();
  expect(store.getState().roomError).toBe("captcha-failed");
  expect(repository.createRoom).not.toHaveBeenCalled();

  expect(await store.getState().createRoom()).toBeUndefined();
  expect(store.getState().roomError).toBeUndefined();
  expect(repository.createRoom).not.toHaveBeenCalled();
});

test("what a player does is counted once it is done, and never when it fails", async () => {
  const { analytics, repository, store, stream } = await openRoom({
    createRoom: vi
      .fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValue({ code: "ABCDE" }),
    joinRoom: vi
      .fn()
      .mockRejectedValueOnce(new ApiError("password-needed", 400))
      .mockResolvedValue(undefined),
    placeGuess: vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValue(undefined),
  });
  store.getState().loadPlayer();
  await store.getState().createRoom("Solo");
  store.getState().writeName("Irene");
  await store.getState().joinFromHome("ABCDE");
  stream.handlers?.onRoom(guessing({ roundNumber: 2 }));
  await store.getState().placePin({ lat: 1, lng: 2 });
  await store.getState().confirmGuess();
  expect(repository.placeGuess).toHaveBeenCalledTimes(2);
  expect(analytics.capture).not.toHaveBeenCalled();

  await store.getState().confirmGuess();
  await store.getState().createRoom("Solo");
  await store.getState().joinRoom("ABCDE");
  expect(analytics.capture.mock.calls).toEqual([
    ["guess_confirmed", { is_solo: false, round_number: 2 }],
    ["room_created", { is_solo: true }],
    ["room_joined"],
  ]);
});

test("the button that was pressed is busy until the room's page is open", async () => {
  const { repository, store } = await openRoom();
  store.getState().loadPlayer();
  store.getState().writeName("Irene");
  const page = Promise.withResolvers<void>();
  const openPage = vi.fn(() => page.promise);
  const creating = store.getState().createRoom(undefined, openPage);
  expect(store.getState().runningTask).toEqual({ kind: RoomTask.Create });
  await vi.waitFor(() => expect(openPage).toHaveBeenCalledWith("ABCDE"));
  expect(store.getState().isRoomBusy).toBe(true);
  page.resolve();
  expect(await creating).toBe("ABCDE");
  expect(store.getState()).toMatchObject({
    isRoomBusy: false,
    runningTask: undefined,
  });

  vi.mocked(repository.createRoom).mockRejectedValueOnce(
    new ApiError("server-full", 503),
  );
  const failing = store.getState().createRoom("You", openPage);
  expect(store.getState().runningTask).toEqual({ kind: RoomTask.PlaySolo });
  expect(await failing).toBeUndefined();
  expect(openPage).toHaveBeenCalledOnce();
  expect(store.getState()).toMatchObject({
    isRoomBusy: false,
    runningTask: undefined,
    roomError: "server-full",
  });
});

test("the progress goes on from the button to the first sight of the room", async () => {
  const { store, stream } = await openRoom();
  store.getState().closeRoom();
  expect(isRoomOpening(store.getState())).toBe(false);
  const creating = store.getState().createRoom("You");
  expect(isRoomOpening(store.getState())).toBe(true);
  await creating;
  const entering = store.getState().enterRoom("ABCDE");
  expect(isRoomOpening(store.getState())).toBe(true);
  await entering;
  expect(isRoomOpening(store.getState())).toBe(true);
  stream.handlers?.onRoom(createRoomDTO());
  expect(isRoomOpening(store.getState())).toBe(false);
});

test("who was just given a seat is not asked about it, and a reload is", async () => {
  const { repository, store, stream } = await openRoom();
  store.getState().closeRoom();
  vi.mocked(repository.previewRoom).mockClear();
  await store.getState().createRoom("You");
  await store.getState().enterRoom("ABCDE");
  expect(repository.previewRoom).not.toHaveBeenCalled();
  expect(stream.isClosed).toBe(false);
  store.getState().closeRoom();
  await store.getState().enterRoom("ABCDE");
  expect(repository.previewRoom).toHaveBeenCalledOnce();
});

test("a seat given up without a connection stays on the first screen", async () => {
  const { repository, store } = await openRoom();
  store.setState({
    lastRoomCode: "ABCDE",
    keptSeat: { code: "ABCDE", others: [] },
  });
  vi.mocked(repository.giveUpSeat).mockRejectedValueOnce(new TypeError("down"));
  await store.getState().giveUpKeptSeat();
  expect(store.getState()).toMatchObject({
    keptSeat: { code: "ABCDE" },
    lastRoomCode: "ABCDE",
    roomError: "offline",
  });
  vi.mocked(repository.giveUpSeat).mockRejectedValueOnce(
    new ApiError("room-not-found", 404),
  );
  await store.getState().giveUpKeptSeat();
  expect(store.getState()).toMatchObject({
    keptSeat: undefined,
    lastRoomCode: undefined,
    roomError: undefined,
  });
});

test("a seat given up late forgets its own room, and not the one entered meanwhile", async () => {
  const answer = Promise.withResolvers<void>();
  const { store } = await openRoom({ giveUpSeat: () => answer.promise });
  const keptSeat = { code: "ABCDE", others: [] };
  store.setState({ lastRoomCode: "ABCDE", keptSeat });
  const givingUp = store.getState().giveUpKeptSeat();
  store.getState().rememberRoom("OTHER");
  answer.resolve();
  await givingUp;
  expect(store.getState()).toMatchObject({
    keptSeat: undefined,
    lastRoomCode: "OTHER",
  });
});

test("whoever joins from the door waits without a gap until the room shows", async () => {
  const { store, stream } = await openRoom({
    previewRoom: vi.fn(async () => outside),
  });
  store.getState().loadPlayer();
  store.getState().writeName("Irene");
  expect(store.getState().seat).toBe(Seat.Outside);
  const joining = store.getState().joinRoom("ABCDE");
  const seen: boolean[] = [isRoomOpening(store.getState())];
  store.subscribe((state) => seen.push(isRoomOpening(state)));
  expect(await joining).toBe(true);
  expect(store.getState()).toMatchObject({
    seat: Seat.Inside,
    room: undefined,
    runningTask: undefined,
  });
  expect(new Set(seen)).toEqual(new Set([true]));
  stream.handlers?.onRoom(createRoomDTO());
  expect(isRoomOpening(store.getState())).toBe(false);
});

test("a stream refused right after joining leads back to the door", async () => {
  vi.useFakeTimers();
  const { store, stream } = await openRoom({
    previewRoom: vi.fn(async () => outside),
  });
  store.getState().loadPlayer();
  store.getState().writeName("Irene");
  await store.getState().joinRoom("ABCDE");
  stream.handlers?.onRefused();
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.getState().seat).toBe(Seat.Outside);
  expect(isRoomOpening(store.getState())).toBe(false);
  vi.useRealTimers();
});
