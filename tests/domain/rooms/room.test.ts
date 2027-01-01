import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import { type Room, RoomTiming } from "~/modules/rooms/domain/room";
import {
  MessageKind,
  RoomPhase,
  VideoStatus,
} from "~/modules/rooms/domain/room-phase";
import { DefaultRoomSettings } from "~/modules/rooms/domain/room-settings";
import { createRoom, startRound, videos } from "~/tests/support/rooms";

const pin = { lat: 0, lng: 0, isConfirmed: true };

function playRound(room: Room, now: number) {
  const round = startRound(room, now);
  for (const { id } of room.players.values()) {
    room.placeGuess(id, round.id, pin, now);
  }
}

describe("a match", () => {
  test("goes from the lobby to the ranking and back", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    expect(room.phase).toBe(RoomPhase.Loading);
    playRound(room, 1_000);
    expect(room.phase).toBe(RoomPhase.Reveal);
    room.tick(1_000 + RoomTiming.revealMs);
    expect(room.phase).toBe(RoomPhase.Loading);
    playRound(room, 20_000);
    room.advance("ana", RoomPhase.Reveal, 21_000);
    expect(room.phase).toBe(RoomPhase.Finished);
    expect(room.match?.rounds).toHaveLength(2);
    expect(room.totalOf("ana")).toBeGreaterThan(0);
    room.advance("ana", RoomPhase.Finished, 22_000);
    expect(room.phase).toBe(RoomPhase.Lobby);
    expect(room.totalOf("ana")).toBe(0);
  });

  test("needs enough videos", () => {
    const room = createRoom({ options: { rounds: 5 } });
    expect(() => room.start("ana", videos.slice(0, 4), videos, 0)).toThrow(
      "too-few-videos",
    );
    expect(room.phase).toBe(RoomPhase.Lobby);
  });

  test("is the host's to configure, start and advance", () => {
    const room = createRoom();
    expect(() => room.setOptions("bia", DefaultMatchOptions)).toThrow(
      "host-only",
    );
    expect(() => room.start("bia", videos, videos, 0)).toThrow("host-only");
    room.start("ana", videos, videos, 0);
    expect(() => room.advance("bia", RoomPhase.Loading, 0)).toThrow(
      "host-only",
    );
    expect(() => room.setOptions("ana", DefaultMatchOptions)).toThrow(
      "match-running",
    );
  });

  test("ignores a second click on next", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    playRound(room, 0);
    room.advance("ana", RoomPhase.Reveal, 0);
    room.advance("ana", RoomPhase.Reveal, 0);
    expect(room.match?.rounds).toHaveLength(2);
    expect(room.phase).toBe(RoomPhase.Loading);
  });

  test("lets a solo player read the reveal for as long as they want", () => {
    const room = createRoom({ players: ["ana"], isSolo: true });
    room.start("ana", videos, videos, 0);
    playRound(room, 0);
    expect(room.phase).toBe(RoomPhase.Reveal);
    expect(room.phaseEndsAt).toBeUndefined();
    expect(() => room.join("bia", { name: "Bia", emoji: "🐸" }, 0)).toThrow(
      "room-solo",
    );
  });
});

describe("the clock", () => {
  test("starts when every online player sees the video", () => {
    const room = createRoom({ options: { seconds: 60 } });
    room.start("ana", videos, videos, 0);
    const id = room.round?.id ?? 0;
    room.reportVideo("ana", id, VideoStatus.Playing, 2_000);
    expect(room.phase).toBe(RoomPhase.Loading);
    room.reportVideo("bia", id, VideoStatus.Playing, 3_000);
    expect(room.phase).toBe(RoomPhase.Guessing);
    expect(room.phaseEndsAt).toBe(63_000);
  });

  test("does not wait forever for a slow player", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    room.tick(RoomTiming.loadingMs - 1);
    expect(room.phase).toBe(RoomPhase.Loading);
    room.tick(RoomTiming.loadingMs);
    expect(room.phase).toBe(RoomPhase.Guessing);
  });

  test("ends the round and counts a pin that was never confirmed", () => {
    const room = createRoom({ options: { seconds: 15 } });
    room.start("ana", videos, videos, 0);
    const round = startRound(room, 0);
    const { lat, lng } = round.video;
    room.placeGuess("ana", round.id, { lat, lng, isConfirmed: false }, 5_000);
    expect(room.phase).toBe(RoomPhase.Guessing);
    room.tick(15_000);
    expect(room.phase).toBe(RoomPhase.Reveal);
    expect(room.totalOf("ana")).toBe(5000);
    expect(room.totalOf("bia")).toBe(0);
  });

  test("has no end without a limit, until the host ends it", () => {
    const room = createRoom({ options: { seconds: 0 } });
    room.start("ana", videos, videos, 0);
    startRound(room, 0);
    room.tick(10 * 3_600_000);
    expect(room.phase).toBe(RoomPhase.Guessing);
    room.advance("ana", RoomPhase.Guessing, 0);
    expect(room.phase).toBe(RoomPhase.Reveal);
  });
});

describe("guesses", () => {
  test("cannot change once confirmed", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const round = startRound(room, 0);
    room.placeGuess("ana", round.id, pin, 0);
    room.placeGuess("ana", round.id, { ...pin, lat: 40 }, 0);
    expect(round.guesses.get("ana")?.lat).toBe(0);
  });

  test("are refused after the round and from strangers", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    expect(() => room.placeGuess("eve", id, pin, 0)).toThrow("not-a-player");
    playRound(room, 0);
    expect(() => room.placeGuess("ana", id, pin, 0)).toThrow("round-over");
  });

  test("are confirmed only once the clock runs, or loading would earn the speed bonus", () => {
    const room = createRoom({ options: { hasSpeedBonus: true } });
    room.start("ana", videos, videos, 0);
    const roundId = room.round?.id ?? 0;
    expect(() => room.placeGuess("ana", roundId, pin, 0)).toThrow("round-over");
    const early = { ...pin, isConfirmed: false };
    room.placeGuess("ana", roundId, early, 0);
    expect(room.round?.guesses.get("ana")).toMatchObject(early);
  });

  test("end the round only when everyone online has confirmed", () => {
    const room = createRoom({ players: ["ana", "bia", "caio"] });
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.placeGuess("ana", id, pin, 0);
    room.placeGuess("bia", id, pin, 0);
    expect(room.phase).toBe(RoomPhase.Guessing);
    room.leave("caio", 0);
    expect(room.phase).toBe(RoomPhase.Reveal);
  });

  test("wait a moment for the last undecided player to reload", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.placeGuess("ana", id, pin, 0);
    room.setOnline("bia", false, 1_000);
    expect(room.deadline).toBe(1_000 + RoomTiming.dropGraceMs);
    room.setOnline("bia", true, 3_000);
    room.tick(1_000 + RoomTiming.dropGraceMs);
    expect(room.phase).toBe(RoomPhase.Guessing);
    room.setOnline("bia", false, 20_000);
    room.tick(20_000 + RoomTiming.dropGraceMs);
    expect(room.phase).toBe(RoomPhase.Reveal);
  });

  test("earn the speed bonus by the time left", () => {
    const room = createRoom({ options: { seconds: 60, hasSpeedBonus: true } });
    room.start("ana", videos, videos, 0);
    const round = startRound(room, 0);
    const { lat, lng } = round.video;
    const exact = { lat, lng, isConfirmed: true };
    room.placeGuess("ana", round.id, exact, 0);
    room.placeGuess("bia", round.id, exact, 30_000);
    expect(room.totalOf("ana")).toBe(5500);
    expect(room.totalOf("bia")).toBe(5250);
  });
});

describe("a video that fails", () => {
  test("is replaced without costing the round", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const failed = room.round?.video.id;
    room.reportVideo("ana", room.round?.id ?? 0, VideoStatus.Failed, 1_000);
    expect(room.round?.video.id).not.toBe(failed);
    expect(room.phase).toBe(RoomPhase.Loading);
    expect(room.match?.rounds).toHaveLength(1);
    expect(room.match?.drawn).toHaveLength(2);
  });

  test("for one of many stays, because the others are watching it", () => {
    const room = createRoom({ players: ["ana", "bia", "caio"] });
    room.start("ana", videos, videos, 0);
    const id = room.round?.id ?? 0;
    room.reportVideo("ana", id, VideoStatus.Failed, 0);
    room.reportVideo("bia", id, VideoStatus.Playing, 0);
    room.reportVideo("caio", id, VideoStatus.Playing, 0);
    expect(room.round?.id).toBe(id);
    expect(room.phase).toBe(RoomPhase.Guessing);
  });

  test("stays once somebody has confirmed", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.placeGuess("ana", id, pin, 0);
    room.reportVideo("bia", id, VideoStatus.Failed, 0);
    expect(room.round?.id).toBe(id);
  });

  test("cannot be claimed by who saw it play, nor late in the round", () => {
    const room = createRoom({ players: ["ana"] });
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.reportVideo("ana", id, VideoStatus.Failed, 1_000);
    expect(room.round?.id).toBe(id);
    room.join("bia", { name: "Bia", emoji: "🐸" }, 2_000);
    room.setOnline("bia", true, 2_000);
    const late = RoomTiming.videoFailureMs + 1;
    room.reportVideo("bia", id, VideoStatus.Failed, late);
    expect(room.round?.id).toBe(id);
  });

  test("cannot reopen a match that ended", () => {
    const room = createRoom({ options: { rounds: 1, seconds: 15 } });
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.tick(15_000);
    room.advance("ana", RoomPhase.Reveal, 15_000);
    room.join("caio", { name: "Caio", emoji: "🐸" }, 15_000);
    room.setOnline("caio", true, 15_000);
    for (const player of ["ana", "bia", "caio"]) {
      room.reportVideo(player, id, VideoStatus.Failed, 15_000);
    }
    expect(room.phase).toBe(RoomPhase.Finished);
  });

  test("never takes the video that a later round needs", () => {
    const room = createRoom({ options: { rounds: 3 } });
    room.start("ana", videos.slice(0, 4), videos, 0);
    for (let round = 0; round < 3; round += 1) {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const id = room.round?.id ?? 0;
        room.reportVideo("ana", id, VideoStatus.Failed, 0);
        room.reportVideo("bia", id, VideoStatus.Failed, 0);
      }
      playRound(room, 0);
      room.advance("ana", RoomPhase.Reveal, 0);
    }
    expect(room.phase).toBe(RoomPhase.Finished);
    expect(room.match?.drawn).toHaveLength(4);
  });

  test("is given up on after three replacements", () => {
    const room = createRoom({ players: ["ana"] });
    room.start("ana", videos, videos, 0);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      room.reportVideo("ana", room.round?.id ?? 0, VideoStatus.Failed, 0);
    }
    expect(room.match?.drawn).toHaveLength(4);
    expect(room.phase).toBe(RoomPhase.Guessing);
  });
});

describe("people coming and going", () => {
  test("a late player joins the round under way", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const round = startRound(room, 0);
    room.join("caio", { name: "Caio", emoji: "🐸" }, 5_000);
    room.setOnline("caio", true, 5_000);
    for (const id of ["ana", "bia", "caio"]) {
      room.placeGuess(id, round.id, pin, 6_000);
    }
    expect(round.results.map(({ playerId }) => playerId)).toContain("caio");
  });

  test("a player who comes back keeps the points", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    playRound(room, 0);
    const total = room.totalOf("bia");
    room.setOnline("bia", false, 0);
    room.tick(60_000);
    room.join("bia", { name: "Bia", emoji: "🐸" }, 60_000);
    room.setOnline("bia", true, 60_000);
    expect(room.players.size).toBe(2);
    expect(room.totalOf("bia")).toBe(total);
  });

  test("someone who leaves in the middle keeps the points and holds nobody up", () => {
    const room = createRoom({ players: ["ana", "bia", "caio"] });
    room.start("ana", videos, videos, 0);
    playRound(room, 0);
    const total = room.totalOf("caio");
    room.leave("caio", 0);
    expect(room.messages.at(-1)?.kind).toBe(MessageKind.Left);
    room.advance("ana", RoomPhase.Reveal, 0);
    const { id } = startRound(room, 0);
    room.placeGuess("ana", id, pin, 0);
    room.placeGuess("bia", id, pin, 0);
    expect(room.phase).toBe(RoomPhase.Reveal);
    room.setOnline("caio", true, 1_000);
    expect(room.totalOf("caio")).toBe(total);
    expect(total).toBeGreaterThan(0);
  });

  test("another browser takes an empty seat back by its name", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.placeGuess("bia", id, pin, 0);
    room.setOnline("bia", false, 0);
    room.join("phone", { name: " BIA ", emoji: "🐸" }, 1_000);
    expect(room.players.size).toBe(2);
    expect(room.findSeat("phone")).toMatchObject({ id: "bia", emoji: "🐸" });
    expect(room.round?.guesses.get("bia")?.isConfirmed).toBe(true);
    expect(room.findSeat("bia")).toBeUndefined();
  });

  test("a browser whose seat was taken sits somewhere else", () => {
    const room = createRoom();
    room.setOnline("bia", false, 0);
    room.join("phone", { name: "bia", emoji: "🐸" }, 0);
    room.setOnline("bia", true, 0);
    room.join("bia", { name: "bia", emoji: "🦜" }, 0);
    expect(room.players.size).toBe(3);
    expect(room.findSeat("bia")?.id).not.toBe(room.findSeat("phone")?.id);
  });

  test("a name does not open the seat of someone who is there", () => {
    const room = createRoom();
    room.join("eve", { name: "ana", emoji: "🐸" }, 0);
    expect(room.players.size).toBe(3);
    expect(room.findSeat("ana")?.id).toBe("ana");
  });

  test("a solo player comes back from another browser", () => {
    const room = createRoom({ players: ["ana"], isSolo: true });
    room.setOnline("ana", false, 0);
    room.join("phone", { name: "ana", emoji: "🐸" }, 0);
    expect(room.findSeat("phone")?.id).toBe("ana");
  });

  test("whoever left the last match is not in the next one", () => {
    const room = createRoom({ options: { rounds: 1 } });
    room.start("ana", videos, videos, 0);
    playRound(room, 0);
    room.leave("bia", 0);
    room.advance("ana", RoomPhase.Reveal, 0);
    expect(room.players.size).toBe(2);
    room.start("ana", videos, videos, 0);
    expect([...room.players.keys()]).toEqual(["ana"]);
  });

  test("a room everyone left has a host again when someone returns", () => {
    const room = createRoom();
    room.leave("ana", 0);
    room.leave("bia", 0);
    room.join("caio", { name: "Caio", emoji: "🐸" }, 0);
    expect(room.hostId).toBe("caio");
  });

  test("whoever left can do nothing from the seat until they are back", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    const { id } = startRound(room, 0);
    room.leave("bia", 0);
    expect(() => room.placeGuess("bia", id, pin, 0)).toThrow("not-a-player");
    expect(() => room.say("bia", "oi", 0)).toThrow("not-a-player");
    room.join("bia", { name: "bia", emoji: "🐸" }, 5_000);
    room.placeGuess("bia", id, pin, 5_000);
    expect(room.players.get("bia")?.offlineSince).toBe(5_000);
  });

  test("a host whose connection drops still plays the match they start", () => {
    const room = createRoom();
    room.setOnline("ana", false, 0);
    room.start("ana", videos, videos, 0);
    expect([...room.players.keys()]).toEqual(["ana", "bia"]);
    expect(room.hostId).toBe("ana");
  });

  test("the host leaving passes the room on at once", () => {
    const room = createRoom();
    room.leave("ana", 0);
    expect(room.hostId).toBe("bia");
    expect(room.messages.at(-1)?.kind).toBe(MessageKind.Host);
  });

  test("whoever gives up the seat in a match takes the pins and points along, and the others go on", () => {
    const room = createRoom({ players: ["ana", "bia", "caio"] });
    room.start("ana", videos, videos, 0);
    playRound(room, 0);
    room.leave("ana", 0);
    const messages = room.messages.length;
    room.giveUpSeat("ana", 1_000);
    expect(room.messages).toHaveLength(messages);
    expect([...room.players.keys()]).toEqual(["bia", "caio"]);
    expect(room.hostId).toBe("bia");
    expect(room.totalOf("ana")).toBe(0);
    expect(room.totalOf("bia")).toBeGreaterThan(0);
    expect(room.findSeat("ana")).toBeUndefined();
    room.advance("bia", RoomPhase.Reveal, 1_000);
    const { id } = startRound(room, 1_000);
    room.placeGuess("bia", id, pin, 1_000);
    room.giveUpSeat("caio", 1_000);
    expect(room.phase).toBe(RoomPhase.Reveal);
    expect(room.round?.results.map(({ playerId }) => playerId)).toEqual([
      "bia",
    ]);
  });

  test("a host who gives up the seat while everyone is away leaves the room to one of them", () => {
    const room = createRoom();
    room.start("ana", videos, videos, 0);
    room.setOnline("bia", false, 0);
    room.giveUpSeat("ana", 0);
    expect(room.hostId).toBe("bia");
    expect(room.isVacant).toBe(false);
    room.giveUpSeat("bia", 0);
    expect(room.isVacant).toBe(true);
  });

  test("a host who drops has a moment to come back", () => {
    const room = createRoom();
    room.setOnline("ana", false, 0);
    expect(room.deadline).toBe(RoomTiming.hostGraceMs);
    room.tick(RoomTiming.hostGraceMs - 1);
    expect(room.hostId).toBe("ana");
    room.tick(RoomTiming.hostGraceMs);
    expect(room.hostId).toBe("bia");
  });

  test("a dropped player loses the seat only in the lobby", () => {
    const room = createRoom();
    room.setOnline("bia", false, 0);
    room.tick(RoomTiming.lobbySeatMs);
    expect(room.players.has("bia")).toBe(false);
  });

  test("an empty room is abandoned after ten minutes", () => {
    const room = createRoom();
    room.setOnline("ana", false, 0);
    room.setOnline("bia", false, 1_000);
    expect(room.isAbandoned(RoomTiming.emptyRoomMs)).toBe(false);
    expect(room.isAbandoned(RoomTiming.emptyRoomMs + 1_000)).toBe(true);
  });

  test("a full room refuses the next player", () => {
    const players = Array.from(
      { length: DefaultRoomSettings.maxPlayers },
      (_, index) => `p${index}`,
    );
    const room = createRoom({ players });
    expect(() => room.join("late", { name: "L", emoji: "🐸" }, 0)).toThrow(
      "room-full",
    );
  });
});

describe("chat", () => {
  test("slows down whoever floods it", () => {
    const room = createRoom();
    for (let count = 0; count < 6; count += 1) room.say("ana", "oi", 0);
    expect(() => room.say("ana", "oi", 100)).toThrow("chat-too-fast");
    room.say("bia", "calma", 100);
    room.say("ana", "oi", 9_000);
    expect(room.messages.at(-1)?.text).toBe("oi");
  });

  test("keeps the latest messages only", () => {
    const room = createRoom();
    for (let count = 0; count < 100; count += 1) {
      room.say("ana", String(count), count * 10_000);
    }
    expect(room.messages).toHaveLength(60);
    expect(room.messages.at(-1)?.text).toBe("99");
  });
});

describe("the room's own settings", () => {
  const eve = { name: "eve", emoji: "🐸" };

  test("are the host's, and hold during a match too", () => {
    const room = createRoom();
    expect(() => room.setSettings("bia", { hasChat: false })).toThrow(
      "host-only",
    );
    room.start("ana", videos, videos, 0);
    room.setSettings("ana", { hasChat: false });
    expect(() => room.say("bia", "oi", 0)).toThrow("chat-off");
  });

  test("a player limit closes the door without sending anyone away", () => {
    const room = createRoom({ players: ["ana", "bia", "caio"] });
    room.setSettings("ana", { maxPlayers: 2 });
    expect(room.players.size).toBe(3);
    expect(() => room.join("eve", eve, 0)).toThrow("room-full");
  });

  test("a password stops strangers, even one who types a player's name", () => {
    const room = createRoom();
    room.setSettings("ana", { password: "mapa" });
    room.setOnline("bia", false, 0);
    const asBia = { name: "bia", emoji: "🐸" };
    expect(() => room.join("eve", asBia, 0)).toThrow("password-needed");
    expect(() => room.join("eve", asBia, 0, "globo")).toThrow("wrong-password");
    room.join("bia", asBia, 0);
    room.join("eve", eve, 0, "mapa");
    expect(room.players.size).toBe(3);
    room.setSettings("ana", { password: "" });
    room.join("caio", { name: "caio", emoji: "🐸" }, 0);
    expect(room.players.size).toBe(4);
  });

  test("a new password is asked of who came in with the old one and is gone", () => {
    const room = createRoom();
    room.setSettings("ana", { password: "mapa" });
    room.join("eve", eve, 0, "mapa");
    room.leave("eve", 0);
    room.setSettings("ana", { maxPlayers: 10, password: "mapa" });
    expect(room.asksPassword("eve")).toBe(false);
    room.setSettings("ana", { password: "globo" });
    expect(room.asksPassword("eve")).toBe(true);
    expect(() => room.join("eve", eve, 0, "mapa")).toThrow("wrong-password");
    room.leave("bia", 0);
    expect(room.asksPassword("bia")).toBe(false);
  });

  test("a room remembers the latest browsers that gave the password, and not every one ever", () => {
    const room = createRoom();
    room.setSettings("ana", { password: "mapa" });
    room.join("eve", eve, 0, "mapa");
    room.leave("eve", 0);
    expect(room.asksPassword("eve")).toBe(false);
    for (let count = 0; count < 200; count += 1) {
      room.join(
        `guest ${count}`,
        { name: `Guest ${count}`, emoji: "🐸" },
        0,
        "mapa",
      );
      room.leave(`guest ${count}`, 0);
    }
    expect(room.asksPassword("eve")).toBe(true);
    expect(room.asksPassword("guest 199")).toBe(false);
    expect(room.asksPassword("ana")).toBe(false);
    expect(room.findSeat("guest 199")).toBeUndefined();
  });

  test("a room is listed only while it is public, has room and somebody is in", () => {
    const room = createRoom();
    expect(room.isListed).toBe(false);
    room.setSettings("ana", { isPublic: true });
    expect(room.isListed).toBe(true);
    room.setSettings("ana", { maxPlayers: 2 });
    expect(room.isListed).toBe(false);
    room.setSettings("ana", { maxPlayers: 3 });
    room.setOnline("ana", false, 0);
    room.setOnline("bia", false, 0);
    expect(room.isListed).toBe(false);
  });
});
