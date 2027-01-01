import { Seat } from "~/modules/rooms/client/app/entities/Seat";
import { rankPlayers } from "~/modules/rooms/client/app/utils/ranking";
import { RoomPhase, VideoStatus } from "~/modules/rooms/domain/room-phase";
import { pass, until, Visitor, withBackend } from "~/tests/support/backend";
import { AppBrowser } from "~/tests/support/browser";

withBackend();

type App = ReturnType<AppBrowser["openApp"]>;

function read(app: App) {
  const { room } = app.getState();
  if (!room) throw new Error("The app is in no room.");
  return room;
}

function untilPhase(app: App, phase: RoomPhase) {
  return until(() => expect(app.getState().room?.phase).toBe(phase));
}

async function createRoom(app: App, name = "Ana") {
  app.getState().writeName(name);
  const code = (await app.getState().createRoom()) ?? "";
  await app.getState().enterRoom(code);
  await until(() => expect(app.getState().room?.code).toBe(code));
  return code;
}

async function watchVideo(app: App, ...friends: Visitor[]) {
  await untilPhase(app, RoomPhase.Loading);
  const { round } = read(app);
  await app.getState().reportVideo(round?.id ?? 0, VideoStatus.Playing);
  for (const friend of friends) await friend.watchVideo();
  await untilPhase(app, RoomPhase.Guessing);
}

async function openRound(app: App, ...friends: Visitor[]) {
  await app.getState().startMatch();
  await watchVideo(app, ...friends);
}

test("friends play a whole match, from a name to the ranking", async () => {
  const app = new AppBrowser().openApp();
  const tom = new Visitor();
  const code = await createRoom(app);
  await tom.join(code);
  await until(() => expect(read(app).players).toHaveLength(2));
  await app.getState().setOptions({ rounds: 2 });
  await app.getState().sendMessage("Pronto?");
  await until(() =>
    expect(tom.room?.messages.at(-1)).toMatchObject({
      name: "Ana",
      text: "Pronto?",
    }),
  );

  await openRound(app, tom);
  app.getState().openMap();
  await app.getState().placePin({ lat: -8, lng: -35 });
  expect(tom.room?.players.map(({ hasGuessed }) => hasGuessed)).toEqual([
    false,
    false,
  ]);
  expect(app.getState().isMapOpen).toBe(true);
  await app.getState().confirmGuess();
  expect(app.getState().isMapOpen).toBe(false);
  await tom.guess(40, -3);
  await untilPhase(app, RoomPhase.Reveal);
  expect(read(app).reveals).toEqual(tom.room?.reveals);

  await app.getState().advance();
  await watchVideo(app, tom);
  expect(app.getState().guess).toBeUndefined();
  await app.getState().placePin({ lat: 10, lng: 10 });
  await app.getState().confirmGuess();
  await tom.guess(48, 2);
  await untilPhase(app, RoomPhase.Reveal);
  await app.getState().advance();
  await untilPhase(app, RoomPhase.Finished);

  expect(rankPlayers(read(app).players)).toEqual(
    rankPlayers(tom.hear().players),
  );
  for (const { id, total } of read(app).players) {
    const points = read(app).reveals.flatMap(({ results }) =>
      results.filter(({ playerId }) => playerId === id),
    );
    expect(total).toBe(points.reduce((sum, result) => sum + result.points, 0));
  }
});

test("nothing the app is told before the reveal says where the video is", async () => {
  const browser = new AppBrowser();
  const app = browser.openApp();
  const known: string[] = [];
  app.subscribe((state) => {
    if (state.room?.phase !== RoomPhase.Reveal) {
      known.push(JSON.stringify(state));
    }
  });
  const tom = new Visitor();
  await tom.join(await createRoom(app));
  await openRound(app, tom);
  await tom.guess(12.3456, 65.4321);
  await app.getState().placePin({ lat: 0, lng: 0 });
  await app.getState().confirmGuess();
  await untilPhase(app, RoomPhase.Reveal);
  const [reveal] = read(app).reveals;
  if (!reveal) throw new Error("Nothing was revealed.");
  const { place, credit } = reveal;
  const told = known.join("\n");
  expect(told).toContain(credit.youtubeId);
  for (const secret of [
    place.city.en,
    place.city["pt-BR"],
    place.spot ?? place.city.en,
    `"country":"${place.country}"`,
    String(place.lat),
    String(place.lng),
    credit.title,
    credit.channel,
    "12.3456",
  ]) {
    expect(told).not.toContain(secret);
  }
});

test("a reload in the middle of a round finds the pin, the points and the seat", async () => {
  const browser = new AppBrowser();
  const app = browser.openApp();
  const tom = new Visitor();
  const code = await createRoom(app);
  await tom.join(code);
  await openRound(app, tom);
  await app.getState().placePin({ lat: 5, lng: 6 });

  const reloaded = browser.openApp();
  expect(reloaded.getState()).toMatchObject({
    nameDraft: "Ana",
    lastRoomCode: code,
  });
  await reloaded.getState().enterRoom(code);
  await untilPhase(reloaded, RoomPhase.Guessing);
  expect(reloaded.getState().guess).toMatchObject({ lat: 5, lng: 6 });
  expect(read(reloaded).players).toHaveLength(2);
});

test("when time runs out the map and the chat close, and the last pin counts", async () => {
  const app = new AppBrowser().openApp();
  const tom = new Visitor();
  await tom.join(await createRoom(app));
  await openRound(app, tom);
  app.getState().openMap();
  await app.getState().placePin({ lat: 5, lng: 6 });
  app.getState().setChatOpen(true);
  app.getState().writeDraft("Acho que");
  await pass(read(app).options.seconds * 1_000);
  await untilPhase(app, RoomPhase.Reveal);
  expect(app.getState()).toMatchObject({
    isMapOpen: false,
    isChatOpen: false,
    chatDraft: "Acho que",
  });
  const [reveal] = read(app).reveals;
  const mine = reveal?.results.find(
    ({ playerId }) => playerId === read(app).meId,
  );
  expect(mine?.guess).toMatchObject({ lat: 5, lng: 6 });
  app.getState().toggleMap();
  expect(app.getState().isMapOpen).toBe(false);
});

test("a pin placed without a connection arrives when it is back", async () => {
  const browser = new AppBrowser();
  const app = browser.openApp();
  const tom = new Visitor();
  await tom.join(await createRoom(app));
  await openRound(app, tom);
  browser.loseConnection();
  await until(() => expect(app.getState().isConnectionLost).toBe(true));
  await app.getState().placePin({ lat: 7, lng: 8 });
  expect(app.getState()).toMatchObject({
    roomError: "offline",
    guess: { lat: 7, lng: 8 },
  });

  browser.findConnection();
  await pass(4_000);
  await until(() => expect(app.getState().isConnectionLost).toBe(false));
  await until(() =>
    expect(read(app).round?.myGuess).toMatchObject({ lat: 7, lng: 8 }),
  );
});

test("a computer that slept through the lobby is back in the room by itself", async () => {
  const browser = new AppBrowser();
  const app = browser.openApp();
  const tom = new Visitor();
  await tom.join(await createRoom(app));
  browser.fallAsleep();
  await pass(70_000);
  expect(tom.room?.players.map(({ name }) => name)).toEqual(["Tom"]);

  browser.wakeUp();
  await until(() => expect(tom.room?.players).toHaveLength(2));
  expect(app.getState().seat).toBe(Seat.Inside);
  await app.getState().sendMessage("Voltei");
  expect(app.getState().roomError).toBeUndefined();
  await until(() => expect(tom.room?.messages.at(-1)?.text).toBe("Voltei"));
});

test("leaving keeps the place, and the first screen knows the way back", async () => {
  const app = new AppBrowser().openApp();
  const tom = new Visitor();
  const code = await createRoom(app);
  await tom.join(code);
  await openRound(app, tom);
  await app.getState().leaveRoom();
  expect(app.getState().room).toBeUndefined();
  await app.getState().findKeptSeat();
  expect(app.getState().keptSeat).toEqual({ code, others: ["🦊 Tom"] });

  await app.getState().enterRoom(code);
  await until(() => expect(app.getState().seat).toBe(Seat.Inside));
  await until(() => expect(read(app).players).toHaveLength(2));
});

test("a place given up frees the seat for good, and a solo room with it", async () => {
  const app = new AppBrowser().openApp();
  const tom = new Visitor();
  const code = await createRoom(app);
  await tom.join(code);
  await openRound(app, tom);
  await app.getState().leaveRoom();
  await app.getState().findKeptSeat();
  await app.getState().giveUpKeptSeat();
  expect(app.getState()).toMatchObject({
    keptSeat: undefined,
    lastRoomCode: undefined,
    roomError: undefined,
  });
  await until(() => expect(tom.room?.players).toHaveLength(1));
  await app.getState().enterRoom(code);
  expect(app.getState().seat).toBe(Seat.Outside);

  const solo = (await app.getState().createRoom("You")) ?? "";
  await app.getState().enterRoom(solo);
  await until(() => expect(app.getState().room?.code).toBe(solo));
  await openRound(app);
  await app.getState().leaveRoom();
  await app.getState().findKeptSeat();
  expect(app.getState().keptSeat?.code).toBe(solo);
  await app.getState().giveUpKeptSeat();
  await app.getState().enterRoom(solo);
  expect(app.getState().seat).toBe(Seat.Missing);
});

test("another browser takes an empty seat, and the first one is outside", async () => {
  const phone = new AppBrowser();
  const onPhone = phone.openApp();
  const tom = new Visitor();
  const code = await createRoom(onPhone);
  await tom.join(code);
  await openRound(onPhone, tom);
  await onPhone.getState().placePin({ lat: 1, lng: 2 });
  onPhone.getState().closeRoom();
  phone.close();

  const app = new AppBrowser().openApp();
  await app.getState().enterRoom(code);
  expect(app.getState()).toMatchObject({
    seat: Seat.Outside,
    roomPreview: { isPlaying: true },
  });
  const seat = app
    .getState()
    .roomPreview?.players.find(({ isOnline }) => !isOnline);
  expect(await app.getState().joinRoom(code, seat)).toBe(true);
  await untilPhase(app, RoomPhase.Guessing);
  expect(app.getState().guess).toMatchObject({ lat: 1, lng: 2 });

  const again = phone.openApp();
  await again.getState().enterRoom(code);
  expect(again.getState().seat).toBe(Seat.Outside);
});

test("a room everyone left is said to be gone, and is forgotten", async () => {
  const app = new AppBrowser().openApp();
  const tom = new Visitor();
  await tom.join(await createRoom(app));
  app.getState().closeRoom();
  tom.close();
  const code = app.getState().lastRoomCode ?? "";
  await pass(11 * 60_000);
  await app.getState().findKeptSeat();
  expect(app.getState()).toMatchObject({
    keptSeat: undefined,
    lastRoomCode: undefined,
  });
  await app.getState().enterRoom(code);
  expect(app.getState().seat).toBe(Seat.Missing);
});

test("a solo match needs no name and is not remembered as one", async () => {
  const app = new AppBrowser().openApp();
  const code = (await app.getState().createRoom("You")) ?? "";
  await app.getState().enterRoom(code);
  await until(() => expect(read(app).isSolo).toBe(true));
  expect(read(app).players.map(({ name }) => name)).toEqual(["You"]);
  expect(app.getState().profile).toBeUndefined();
  expect(app.getState().nameDraft).toBe("");
});
