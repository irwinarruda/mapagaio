import type { MatchOptions } from "~/modules/rooms/domain/match-options";
import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import { Room } from "~/modules/rooms/domain/room";
import { VideoStatus } from "~/modules/rooms/domain/room-phase";
import type { SchedulerGateway } from "~/modules/rooms/server/gateways/scheduler";
import { RoomRepository } from "~/modules/rooms/server/repositories/room.repository";
import { RoomService } from "~/modules/rooms/server/services/room.service";
import { Continent } from "~/modules/videos/domain/continent";
import type { Video } from "~/modules/videos/domain/video";
import { matchesFilter } from "~/modules/videos/domain/video-filter";
import { Light, Movement } from "~/modules/videos/domain/video-kind";
import type { AnalyticsGateway } from "~/server/shared/gateways/analytics";

/** Repeats the same sequence, so a failing draw can be read. */
export function createRandom(seed = 1) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

export function createVideo(change: Partial<Video> & { id: string }): Video {
  return {
    youtubeId: `yt-${change.id}`.padEnd(11, "x").slice(0, 11),
    continent: Continent.SouthAmerica,
    country: "BR",
    city: { en: `City ${change.id}`, "pt-BR": `Cidade ${change.id}` },
    lat: -10,
    lng: -50,
    radiusKm: 2,
    movement: Movement.Walking,
    light: Light.Day,
    startSeconds: [100, 200],
    endSeconds: 600,
    evidence: {
      title: `Title ${change.id}`,
      channel: `Channel ${change.id}`,
      place: `Place ${change.id}`,
      osm: "N1",
    },
    ...change,
  };
}

export const videos = Array.from({ length: 12 }, (_, index) =>
  createVideo({ id: `v${index}`, lat: -30 + index * 5, lng: -60 + index }),
);

export function createRoom({
  players = ["ana", "bia"],
  options = {},
  isSolo = false,
}: {
  players?: string[];
  options?: Partial<MatchOptions>;
  isSolo?: boolean;
} = {}) {
  const room = new Room({
    code: "ABCDE",
    isSolo,
    now: 0,
    random: createRandom(),
  });
  for (const id of players) {
    room.join(id, { name: id, emoji: "🦜" }, 0);
    room.setOnline(id, true, 0);
  }
  const [host = ""] = players;
  room.setOptions(host, { ...DefaultMatchOptions, rounds: 2, ...options });
  return room;
}

/** Everyone sees the video, so the clock starts at `now`. */
export function startRound(room: Room, now: number) {
  const { round } = room;
  if (!round) throw new Error("There is no round to start.");
  for (const { id, isOnline } of room.players.values()) {
    if (isOnline) room.reportVideo(id, round.id, VideoStatus.Playing, now);
  }
  return round;
}

/** A clock the test moves by hand; what is due runs on the way. */
class ManualSchedulerGateway implements SchedulerGateway {
  now = 1_000_000;
  private readonly jobs = new Set<{ time: number; run: () => void }>();

  runAt(time: number, run: () => void) {
    const job = { time, run };
    this.jobs.add(job);
    return () => this.jobs.delete(job);
  }

  advance(ms: number) {
    const end = this.now + ms;
    for (let next = this.nextJob(end); next; next = this.nextJob(end)) {
      this.jobs.delete(next);
      this.now = Math.max(this.now, next.time);
      next.run();
    }
    this.now = end;
  }

  private nextJob(end: number) {
    return [...this.jobs]
      .filter(({ time }) => time <= end)
      .sort((one, other) => one.time - other.time)[0];
  }
}

export function createRoomService(pool: readonly Video[] = videos) {
  const clock = new ManualSchedulerGateway();
  const analytics = { capture: vi.fn<AnalyticsGateway["capture"]>() };
  const service = new RoomService(
    new RoomRepository(),
    {
      findVideos: (filter) =>
        pool.filter((video) => matchesFilter(video, filter)),
    },
    clock,
    analytics,
    { clock: () => clock.now, random: createRandom() },
  );
  return { analytics, clock, service };
}
