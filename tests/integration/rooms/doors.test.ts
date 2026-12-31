import { Seat } from "~/modules/rooms/client/app/entities/Seat";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { pass, until, Visitor, withBackend } from "~/tests/support/backend";
import { AppBrowser } from "~/tests/support/browser";

withBackend();

test("a password is asked once, and only the right one opens the door", async () => {
  const tom = new Visitor();
  const code = await tom.open();
  await tom.act(RoomEndpoints.setSettings, code, { password: "mapa" });
  const browser = new AppBrowser();
  const app = browser.openApp();
  app.getState().writeName("Ana");
  expect(await app.getState().joinFromHome(code)).toBe(true);
  await app.getState().enterRoom(code);
  expect(app.getState()).toMatchObject({
    seat: Seat.Outside,
    roomError: undefined,
    roomPreview: { asksPassword: true },
  });

  app.getState().writePassword("globo");
  expect(await app.getState().joinRoom(code)).toBe(false);
  expect(app.getState().roomError).toBe("wrong-password");
  app.getState().writePassword("mapa");
  expect(await app.getState().joinRoom(code)).toBe(true);
  await until(() => expect(app.getState().room?.players).toHaveLength(2));
  expect(app.getState().room?.settings).toMatchObject({ hasPassword: true });
  expect(app.getState().room?.settings.password).toBeUndefined();

  const reloaded = browser.openApp();
  await reloaded.getState().enterRoom(code);
  await until(() => expect(reloaded.getState().seat).toBe(Seat.Inside));
});

test("the first screen follows the public rooms while it is open", async () => {
  const app = new AppBrowser().openApp();
  const stop = app.getState().watchPublicRooms();
  await until(() => expect(app.getState().publicRooms).toEqual([]));
  const tom = new Visitor();
  const code = await tom.open();
  await tom.act(RoomEndpoints.setSettings, code, { isPublic: true });
  await pass(10_000);
  await until(() =>
    expect(app.getState().publicRooms).toMatchObject([
      { code, hostName: "Tom", playerCount: 1 },
    ]),
  );
  await tom.act(RoomEndpoints.setSettings, code, { isPublic: false });
  await pass(10_000);
  await until(() => expect(app.getState().publicRooms).toEqual([]));
  stop();
  await tom.act(RoomEndpoints.setSettings, code, { isPublic: true });
  await pass(30_000);
  expect(app.getState().publicRooms).toEqual([]);
});

test("a full room keeps the player on the first screen and says why", async () => {
  const tom = new Visitor();
  const code = await tom.open();
  await tom.act(RoomEndpoints.setSettings, code, { maxPlayers: 2 });
  await new Visitor({ name: "Yuki", emoji: "🐙" }).join(code);
  const app = new AppBrowser().openApp();
  app.getState().writeName("Ana");
  expect(await app.getState().joinFromHome(code)).toBe(false);
  expect(app.getState().roomError).toBe("room-full");
});

test("a code that opens nothing is an error, and one without a name goes on to ask", async () => {
  const app = new AppBrowser().openApp();
  expect(await app.getState().joinFromHome("ZZZZZ")).toBe(true);
  app.getState().writeName("Ana");
  expect(await app.getState().joinFromHome("ZZZZZ")).toBe(false);
  expect(app.getState().roomError).toBe("room-not-found");
});

test("what a guest may not change goes back to how it was", async () => {
  const tom = new Visitor();
  const code = await tom.open();
  const app = new AppBrowser().openApp();
  app.getState().writeName("Ana");
  await app.getState().joinFromHome(code);
  await app.getState().enterRoom(code);
  await until(() => expect(app.getState().room?.players).toHaveLength(2));
  const before = app.getState().room?.options;
  await app.getState().setOptions({ rounds: 10 });
  expect(app.getState().room?.options).toEqual(before);
  expect(tom.room?.options).toEqual(before);
  expect(app.getState().roomError).toBe("host-only");
});
