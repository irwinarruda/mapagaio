import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomTiming } from "~/modules/rooms/domain/room";
import { RoomPhase, VideoStatus } from "~/modules/rooms/domain/room-phase";
import { MaxRooms } from "~/modules/rooms/server/services/room.service";
import { createRoomService, videos } from "~/tests/support/rooms";

type Service = ReturnType<typeof createRoomService>["service"];

/** One browser: what it was last sent, and everything it was ever sent. */
function connect(service: Service, code: string, session: string) {
  const received: RoomDTO[] = [];
  const onClosed = vi.fn();
  const close = service.subscribe(
    code,
    session,
    (room) => received.push(room),
    onClosed,
  );
  return {
    session,
    onClosed,
    close,
    received,
    get room() {
      const room = received.at(-1);
      if (!room) throw new Error("Nothing was sent.");
      return room;
    },
  };
}

function openRoom(guests: string[] = ["bia"]) {
  const { analytics, service, clock } = createRoomService();
  const profile = { name: "Ana", emoji: "🦜" };
  const code = service.createRoom("ana", profile, false);
  for (const guest of guests) {
    service.joinRoom(code, guest, { profile: { name: guest, emoji: "🐸" } });
  }
  const players = ["ana", ...guests].map((name) =>
    connect(service, code, name),
  );
  const [host = connect(service, code, "ana")] = players;
  service.setOptions(code, "ana", {
    ...host.room.options,
    rounds: 3,
    seconds: 30,
  });
  return { analytics, service, clock, code, host, players };
}

function watchVideo({
  service,
  code,
  host,
  players,
}: Pick<ReturnType<typeof openRoom>, "service" | "code" | "host" | "players">) {
  const roundId = host.room.round?.id ?? 0;
  for (const { session } of players) {
    service.reportVideo(code, session, {
      roundId,
      status: VideoStatus.Playing,
    });
  }
  return roundId;
}

test("three players play a whole match and see the same ranking", () => {
  const game = openRoom(["bia", "caio"]);
  const { service, clock, code, host, players } = game;
  service.startMatch(code, "ana");
  for (let round = 1; round <= 3; round += 1) {
    const roundId = watchVideo(game);
    expect(host.room.phase).toBe(RoomPhase.Guessing);
    expect(host.room.roundNumber).toBe(round);
    for (const [index, { session }] of players.entries()) {
      service.placeGuess(code, session, {
        roundId,
        lat: -10 - index * 20,
        lng: -55,
        isConfirmed: true,
      });
    }
    expect(host.room.phase).toBe(RoomPhase.Reveal);
    expect(host.room.reveals).toHaveLength(round);
    clock.advance(RoomTiming.revealMs);
  }
  const rankings = players.map(({ room }) =>
    room.players.map(({ name, total }) => [name, total]),
  );
  expect(host.room.phase).toBe(RoomPhase.Finished);
  expect(rankings[1]).toEqual(rankings[0]);
  expect(rankings[2]).toEqual(rankings[0]);
  const earned = host.room.reveals.flatMap(({ results }) => results);
  const total = earned.reduce((sum, { points }) => sum + points, 0);
  expect(host.room.players.reduce((sum, player) => sum + player.total, 0)).toBe(
    total,
  );
});

test("a match is counted once when it starts and once when it ends", () => {
  const game = openRoom(["bia", "caio"]);
  const { analytics, service, clock, code, host } = game;
  service.startMatch(code, "ana");
  expect(() => service.startMatch(code, "ana")).toThrow("match-running");
  for (let round = 1; round <= 3; round += 1) {
    watchVideo(game);
    clock.advance(30_000);
    if (round < 3) clock.advance(RoomTiming.revealMs);
  }
  expect(analytics.capture).toHaveBeenCalledTimes(1);
  service.advance(code, "ana", RoomPhase.Reveal);
  expect(host.room.phase).toBe(RoomPhase.Finished);
  service.sendMessage(code, "bia", "gg");
  clock.advance(60_000);
  const match = {
    is_solo: false,
    player_count: 3,
    round_count: 3,
    round_seconds: 30,
    scope: "world",
  };
  expect(analytics.capture.mock.calls).toEqual([
    ["match_started", match],
    ["match_finished", match],
  ]);
});

test("nothing sent before the reveal says where the video is", () => {
  const game = openRoom();
  const { service, clock, code, host, players } = game;
  service.startMatch(code, "ana");
  const roundId = watchVideo(game);
  const pin = { roundId, lat: 12.34, lng: 56.78, isConfirmed: true };
  const doubt = { ...pin, lat: 43.21, isConfirmed: false };
  service.placeGuess(code, "ana", doubt);
  service.placeGuess(code, "ana", pin);
  const [, guest] = players;
  const youtubeId = host.room.round?.youtubeId;
  const video = videos.find((each) => each.youtubeId === youtubeId);
  if (!video || !guest) throw new Error("The round has no video.");

  const secrets = [
    video.city.en,
    video.city["pt-BR"],
    video.evidence.title,
    video.evidence.channel,
    video.evidence.place,
    `"id":"${video.id}"`,
    `"lat":${video.lat}`,
    `"lng":${video.lng}`,
    `"country":`,
  ];
  const sent = JSON.stringify(players.flatMap(({ received }) => received));
  for (const secret of secrets) expect(sent).not.toContain(secret);
  // Nor does a guess reach the others before the round is over.
  expect(JSON.stringify(guest.received)).not.toMatch(/12\.34|43\.21/);
  expect(guest.room.players[0]?.hasGuessed).toBe(true);

  clock.advance(30_000);
  expect(guest.room.phase).toBe(RoomPhase.Reveal);
  expect(JSON.stringify(guest.room)).toContain(video.city.en);
  expect(JSON.stringify(guest.room)).toContain("12.34");
});

test("nobody can read another player's secret", () => {
  const { players, code } = openRoom();
  const sent = JSON.stringify(players.flatMap(({ received }) => received));
  expect(sent).not.toMatch(/"(ana|session)"/);
  expect(code).toHaveLength(5);
});

test("a player with two tabs is online until both close", () => {
  const { service, code, host, players } = openRoom();
  const second = connect(service, code, "bia");
  players[1]?.close();
  expect(host.room.players[1]?.isOnline).toBe(true);
  second.close();
  expect(host.room.players[1]?.isOnline).toBe(false);
});

test("whoever leaves stops hearing the room in every tab, and nobody else does", () => {
  const game = openRoom(["bia", "caio"]);
  const { service, code, host, players } = game;
  const second = connect(service, code, "bia");
  service.startMatch(code, "ana");
  const [, first, caio] = players;
  service.leaveRoom(code, "bia");
  const heard = [first?.received.length, second.received.length];
  expect(first?.onClosed).toHaveBeenCalledOnce();
  expect(second.onClosed).toHaveBeenCalledOnce();
  first?.close();
  second.close();
  service.sendMessage(code, "ana", "Tchau!");
  expect([first?.received.length, second.received.length]).toEqual(heard);
  expect(caio?.onClosed).not.toHaveBeenCalled();
  expect(host.room.players[1]).toMatchObject({ name: "bia", isOnline: false });
});

test("reloading in the middle of a round brings the pin back", () => {
  const game = openRoom();
  const { service, code, players } = game;
  service.startMatch(code, "ana");
  const roundId = watchVideo(game);
  players[1]?.close();
  expect(() =>
    service.placeGuess(code, "eve", {
      roundId,
      lat: 1,
      lng: 1,
      isConfirmed: true,
    }),
  ).toThrow("not-a-player");
  service.placeGuess(code, "bia", {
    roundId,
    lat: 1,
    lng: 2,
    isConfirmed: false,
  });
  const back = connect(service, code, "bia");
  expect(back.room.round?.myGuess).toEqual({
    lat: 1,
    lng: 2,
    isConfirmed: false,
  });
});

test("the match goes on after the host closes the browser", () => {
  const game = openRoom();
  const { service, clock, code, players } = game;
  service.startMatch(code, "ana");
  watchVideo(game);
  players[0]?.close();
  clock.advance(RoomTiming.hostGraceMs);
  const [, guest] = players;
  expect(guest?.room.hostId).toBe(guest?.room.meId);
  clock.advance(30_000);
  expect(guest?.room.reveals.length).toBeGreaterThan(0);
  expect(() => service.advance(code, "bia", RoomPhase.Reveal)).not.toThrow();
});

test("a room nobody is in is deleted, and one never opened too", () => {
  const { service, clock, code, players } = openRoom();
  const other = service.createRoom("zoe", { name: "Zoe", emoji: "🐸" }, true);
  for (const { close } of players) close();
  clock.advance(RoomTiming.emptyRoomMs + 1);
  expect(() => service.previewRoom(code)).toThrow("room-not-found");
  expect(() => service.previewRoom(other)).toThrow("room-not-found");
});

test("a solo room is gone the moment its player gives up the seat", () => {
  const { service, clock } = createRoomService();
  const code = service.createRoom("zoe", { name: "Zoe", emoji: "🐸" }, true);
  const zoe = connect(service, code, "zoe");
  service.startMatch(code, "zoe");
  const heard = zoe.received.length;
  service.giveUpSeat(code, "zoe");
  expect(zoe.onClosed).toHaveBeenCalledOnce();
  expect(() => service.previewRoom(code)).toThrow("room-not-found");
  zoe.close();
  clock.advance(RoomTiming.emptyRoomMs * 2);
  expect(zoe.received).toHaveLength(heard);
});

test("a shared room stays until the last seat is given up, and nobody gives up another's", () => {
  const { service, code, host } = openRoom();
  service.startMatch(code, "ana");
  expect(() => service.giveUpSeat(code, "eve")).toThrow("not-a-player");
  service.giveUpSeat(code, "bia");
  expect(host.room.players.map(({ name }) => name)).toEqual(["Ana"]);
  expect(service.previewRoom(code, "bia").isMember).toBe(false);
  service.giveUpSeat(code, "ana");
  expect(() => service.previewRoom(code)).toThrow("room-not-found");
});

test("another browser goes on with the points, and the first one loses the seat", () => {
  const { service, code, players } = openRoom();
  const [, bia] = players;
  bia?.close();
  service.joinRoom(code, "bia's phone", {
    profile: { name: "bia", emoji: "🐸" },
  });
  const phone = connect(service, code, "bia's phone");
  expect(phone.room.meId).toBe(bia?.room.meId);
  expect(phone.room.players).toHaveLength(2);
  expect(service.previewRoom(code, "bia").isMember).toBe(false);
  expect(() => service.sendMessage(code, "bia", "oi")).toThrow("not-a-player");
});

test("only a player can listen", () => {
  const { service, code } = openRoom();
  expect(() => connect(service, code, "eve")).toThrow("not-a-player");
  expect(service.previewRoom(code, "bia").isMember).toBe(true);
  expect(service.previewRoom(code, "eve").isMember).toBe(false);
});

test("only the host is sent the password, and nobody reads it from outside", () => {
  const { service, code, host, players } = openRoom();
  service.setSettings(code, "ana", { password: "mapa", isPublic: true });
  expect(host.room.settings.password).toBe("mapa");
  const outside = [service.previewRoom(code), service.listRooms()];
  const seen = JSON.stringify([players[1]?.received, outside]);
  expect(seen).not.toContain("mapa");
  expect(players[1]?.room.settings.hasPassword).toBe(true);
  expect(service.previewRoom(code).asksPassword).toBe(true);
  expect(service.previewRoom(code, "bia").asksPassword).toBe(false);
  service.leaveRoom(code, "ana");
  expect(players[1]?.room.settings.password).toBe("mapa");
});

test("a guest who slept through the lobby's patience comes back to a room with a password", () => {
  const { service, clock, code, players } = openRoom();
  service.setSettings(code, "ana", { password: "mapa" });
  players[1]?.close();
  clock.advance(RoomTiming.lobbySeatMs + 1);
  expect(() => service.sendMessage(code, "bia", "oi")).toThrow("not-a-player");
  service.joinRoom(code, "bia", { profile: { name: "bia", emoji: "🐸" } });
  expect(() => service.sendMessage(code, "bia", "oi")).not.toThrow();
});

test("the server stops opening rooms before its memory runs out, and opens again when one is gone", () => {
  const { service, clock } = createRoomService();
  const profile = { name: "Ana", emoji: "🦜" };
  for (let count = 0; count < MaxRooms; count += 1) {
    service.createRoom(`visitor ${count}`, profile, false);
  }
  expect(() => service.createRoom("one more", profile, false)).toThrow(
    "server-full",
  );
  clock.advance(RoomTiming.emptyRoomMs);
  expect(service.createRoom("one more", profile, false)).toHaveLength(5);
});
