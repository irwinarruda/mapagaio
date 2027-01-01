import { drawVideo, type Random } from "~/modules/videos/domain/draw-video";
import type { Video } from "~/modules/videos/domain/video";
import { assertValid } from "~/shared/domain/domain-errors";
import type { Coordinates } from "./coordinates";
import { DefaultMatchOptions, type MatchOptions } from "./match-options";
import { isSameName, type Profile } from "./profile";
import { MessageKind, RoomPhase, VideoStatus } from "./room-phase";
import {
  DefaultRoomSettings,
  type RoomSettings,
  type RoomSettingsChange,
} from "./room-settings";
import { chooseScaleKm, scoreGuess } from "./score";

export const MaxMessageLength = 200;
const KeptMessages = 60;
const ChatBurst = { messages: 6, withinMs: 8_000 };

export const RoomTiming = {
  loadingMs: 8_000,
  revealMs: 25_000,
  hostGraceMs: 15_000,
  dropGraceMs: 8_000,
  videoFailureMs: 15_000,
  lobbySeatMs: 60_000,
  emptyRoomMs: 10 * 60_000,
} as const;

const MaxReplacementsPerRound = 3;
const KeptGuestKeys = 200;

export type Player = Profile & {
  id: string;
  color: number;
  isOnline: boolean;
  offlineSince?: number;
  hasLeft?: boolean;
};

export type Message = {
  id: number;
  kind: MessageKind;
  playerId: string;
  name: string;
  emoji: string;
  text: string;
  sentAt: number;
};

export type Guess = Coordinates & {
  isConfirmed: boolean;
  placedAt: number;
};

export type RoundResult = {
  playerId: string;
  guess?: Coordinates;
  distanceKm?: number;
  points: number;
  bonus: number;
};

export type Round = {
  id: number;
  video: Video;
  startSeconds: number;
  startedAt?: number;
  guesses: Map<string, Guess>;
  videoReports: Map<string, VideoStatus>;
  replacements: number;
  results: RoundResult[];
};

export type Match = {
  options: MatchOptions;
  pool: readonly Video[];
  scaleKm: number;
  rounds: Round[];
  drawn: Video[];
};

type RoomInput = {
  code: string;
  isSolo: boolean;
  now: number;
  random: Random;
};

export class Room {
  readonly code: string;
  readonly isSolo: boolean;
  readonly players = new Map<string, Player>();
  readonly messages: Message[] = [];
  options: MatchOptions = DefaultMatchOptions;
  settings: RoomSettings = DefaultRoomSettings;
  password = "";
  phase: RoomPhase = RoomPhase.Lobby;
  phaseEndsAt?: number;
  hostId = "";
  match?: Match;
  private readonly random: Random;
  private readonly seats = new Map<string, string>();
  private readonly seenIds = new Set<string>();
  private readonly guestKeys = new Set<string>();
  private readonly knownKeys = new Set<string>();
  private emptySince?: number;
  private lastId = 0;

  constructor({ code, isSolo, now, random }: RoomInput) {
    this.code = code;
    this.isSolo = isSolo;
    this.random = random;
    this.emptySince = now;
  }

  get round(): Round | undefined {
    return this.match?.rounds.at(-1);
  }

  get isPlaying() {
    return (
      this.phase === RoomPhase.Loading ||
      this.phase === RoomPhase.Guessing ||
      this.phase === RoomPhase.Reveal
    );
  }

  private get isRoundOpen() {
    return (
      this.phase === RoomPhase.Loading || this.phase === RoomPhase.Guessing
    );
  }

  get hasPassword() {
    return this.password !== "";
  }

  get isVacant() {
    return this.players.size === 0;
  }

  get isListed() {
    const hasPeople = this.onlinePlayers().length > 0;
    const isOpen = this.settings.isPublic && !this.isSolo && !this.isFull;
    return isOpen && hasPeople;
  }

  private get isFull() {
    return this.players.size >= this.settings.maxPlayers;
  }

  asksPassword(key = "") {
    const isKnown = this.guestKeys.has(key) || this.seats.has(key);
    return this.hasPassword && !isKnown;
  }

  hasJoined(key = "") {
    return this.seats.has(key) || this.knownKeys.has(key);
  }

  findSeat(key: string) {
    return this.players.get(this.seats.get(key) ?? "");
  }

  join(key: string, profile: Profile, now: number, password = "") {
    if (this.asksPassword(key)) {
      assertValid(password, "password-needed");
      assertValid(password === this.password, "wrong-password");
    }
    const seat = this.findSeat(key) ?? this.takeEmptySeat(key, profile.name);
    if (seat) {
      Object.assign(seat, profile);
      if (!seat.isOnline)
        Object.assign(seat, { offlineSince: now, hasLeft: false });
      this.rememberGuest(key);
      return;
    }
    assertValid(!this.isSolo || this.players.size === 0, "room-solo");
    assertValid(!this.isFull, "room-full");
    let id = key;
    while (this.players.has(id)) id += "-";
    this.seats.set(key, id);
    this.rememberGuest(key);
    this.players.set(id, {
      ...profile,
      id,
      color: this.nextColor(),
      isOnline: false,
      offlineSince: now,
    });
    this.hostId ||= id;
    this.addMessage(MessageKind.Joined, id, "", now);
  }

  leave(id: string, now: number) {
    const player = this.players.get(id);
    if (!player || player.hasLeft) return;
    this.addMessage(MessageKind.Left, id, "", now);
    Object.assign(player, {
      isOnline: false,
      offlineSince: now,
      hasLeft: true,
    });
    if (this.phase === RoomPhase.Lobby) this.removePlayer(id);
    if (this.hostId === id) this.passHost(now);
    this.noteEmptiness(now);
    this.settleRound(now);
  }

  giveUpSeat(id: string, now: number) {
    this.leave(id, now);
    this.removePlayer(id);
    for (const round of this.match?.rounds ?? []) {
      round.guesses.delete(id);
      round.videoReports.delete(id);
      round.results = round.results.filter(({ playerId }) => playerId !== id);
    }
    if (this.hostId === id) this.passHost(now);
  }

  setOnline(id: string, isOnline: boolean, now: number) {
    const player = this.players.get(id);
    if (!player || player.isOnline === isOnline) return;
    player.isOnline = isOnline;
    player.offlineSince = isOnline ? undefined : now;
    player.hasLeft = false;
    this.noteEmptiness(now);
    this.settleRound(now);
  }

  setOptions(id: string, options: MatchOptions) {
    this.assertHost(id);
    assertValid(!this.isPlaying, "match-running");
    this.options = options;
  }

  setSettings(id: string, { password, ...change }: RoomSettingsChange) {
    this.assertHost(id);
    this.settings = { ...this.settings, ...change };
    if (password === undefined || password === this.password) return;
    this.password = password;
    this.guestKeys.clear();
    for (const key of this.seats.keys()) this.guestKeys.add(key);
  }

  say(id: string, text: string, now: number) {
    this.assertPresent(id);
    assertValid(this.settings.hasChat, "chat-off");
    const recent = this.messages.filter(
      (message) =>
        message.kind === MessageKind.Text &&
        message.playerId === id &&
        message.sentAt > now - ChatBurst.withinMs,
    );
    assertValid(recent.length < ChatBurst.messages, "chat-too-fast");
    this.addMessage(MessageKind.Text, id, text, now);
  }

  start(
    id: string,
    pool: readonly Video[],
    places: readonly Coordinates[],
    now: number,
  ) {
    this.assertHost(id);
    assertValid(!this.isPlaying, "match-running");
    assertValid(pool.length >= this.options.rounds, "too-few-videos");
    this.releaseSeats(now, id);
    this.match = {
      options: this.options,
      pool,
      scaleKm: chooseScaleKm(places),
      rounds: [],
      drawn: [],
    };
    this.openRound(now);
  }

  placeGuess(
    id: string,
    roundId: number,
    guess: Coordinates & { isConfirmed: boolean },
    now: number,
  ) {
    const { round } = this;
    this.assertPresent(id);
    const isOpen = guess.isConfirmed
      ? this.phase === RoomPhase.Guessing
      : this.isRoundOpen;
    assertValid(isOpen && round?.id === roundId, "round-over");
    if (round.guesses.get(id)?.isConfirmed) return;
    round.guesses.set(id, { ...guess, placedAt: now });
    this.settleRound(now);
  }

  reportVideo(id: string, roundId: number, status: VideoStatus, now: number) {
    const { round } = this;
    if (!round || round.id !== roundId || !this.players.has(id)) return;
    if (!this.isRoundOpen) return;
    if (round.videoReports.get(id) === VideoStatus.Playing) return;
    round.videoReports.set(id, status);
    this.settleVideo(now);
  }

  advance(id: string, phase: RoomPhase, now: number) {
    this.assertHost(id);
    if (this.phase !== phase) return;
    if (this.phase === RoomPhase.Guessing) this.closeRound(now);
    else if (this.phase === RoomPhase.Reveal) this.moveOn(now);
    else if (this.phase === RoomPhase.Finished) this.backToLobby();
  }

  get deadline(): number | undefined {
    const deadlines = [this.phaseEndsAt, this.guessesSettleAt];
    if (this.emptySince !== undefined) {
      deadlines.push(this.emptySince + RoomTiming.emptyRoomMs);
    }
    for (const player of this.players.values()) {
      if (player.offlineSince === undefined) continue;
      if (player.id === this.hostId && this.hasOnlineGuest()) {
        deadlines.push(waitFor(player, RoomTiming.hostGraceMs));
      }
      if (this.phase === RoomPhase.Lobby) {
        deadlines.push(waitFor(player, RoomTiming.lobbySeatMs));
      }
    }
    const set = deadlines.filter((deadline) => deadline !== undefined);
    return set.length > 0 ? Math.min(...set) : undefined;
  }

  isAbandoned(now: number) {
    return (
      this.emptySince !== undefined &&
      now >= this.emptySince + RoomTiming.emptyRoomMs
    );
  }

  tick(now: number) {
    this.passIdleHost(now);
    if (this.phase === RoomPhase.Lobby) this.releaseSeats(now);
    this.settleRound(now);
    if (this.phaseEndsAt === undefined || now < this.phaseEndsAt) return;
    if (this.phase === RoomPhase.Loading) this.startClock(now);
    else if (this.phase === RoomPhase.Guessing) this.closeRound(now);
    else if (this.phase === RoomPhase.Reveal) this.moveOn(now);
  }

  totalOf(playerId: string) {
    let total = 0;
    for (const { results } of this.match?.rounds ?? []) {
      const result = results.find((entry) => entry.playerId === playerId);
      total += result?.points ?? 0;
    }
    return total;
  }

  private openRound(now: number) {
    const video = this.drawNext();
    assertValid(video, "too-few-videos");
    this.lastId += 1;
    this.match?.rounds.push({
      id: this.lastId,
      video,
      startSeconds: this.chooseStart(video),
      guesses: new Map(),
      videoReports: new Map(),
      replacements: 0,
      results: [],
    });
    this.enter(RoomPhase.Loading, now + RoomTiming.loadingMs);
  }

  private startClock(now: number) {
    const { match, round } = this;
    if (!match || !round) return;
    round.startedAt = now;
    const { seconds } = match.options;
    this.enter(
      RoomPhase.Guessing,
      seconds > 0 ? now + seconds * 1000 : undefined,
    );
    this.settleRound(now);
  }

  private closeRound(now: number) {
    const { match, round } = this;
    if (!match || !round) return;
    round.results = [...this.players.keys()].map((playerId) =>
      this.toResult(playerId, match, round),
    );
    this.enter(
      RoomPhase.Reveal,
      this.isSolo ? undefined : now + RoomTiming.revealMs,
    );
  }

  private toResult(playerId: string, match: Match, round: Round): RoundResult {
    const guess = round.guesses.get(playerId);
    if (!guess) return { playerId, points: 0, bonus: 0 };
    const { lat, lng } = guess;
    return {
      playerId,
      guess: { lat, lng },
      ...scoreGuess({
        guess,
        place: round.video,
        scaleKm: match.scaleKm,
        timeLeftShare: match.options.hasSpeedBonus
          ? this.timeLeftShare(guess, match, round)
          : undefined,
      }),
    };
  }

  private timeLeftShare(guess: Guess, match: Match, round: Round) {
    const lengthMs = match.options.seconds * 1000;
    if (!guess.isConfirmed || !lengthMs || round.startedAt === undefined) {
      return 0;
    }
    const spent = Math.max(0, guess.placedAt - round.startedAt);
    return Math.max(0, 1 - spent / lengthMs);
  }

  private moveOn(now: number) {
    const { match } = this;
    if (!match) return;
    if (match.rounds.length < match.options.rounds) this.openRound(now);
    else this.enter(RoomPhase.Finished);
  }

  private backToLobby() {
    this.match = undefined;
    this.enter(RoomPhase.Lobby);
  }

  private enter(phase: RoomPhase, endsAt?: number) {
    this.phase = phase;
    this.phaseEndsAt = endsAt;
  }

  private settleRound(now: number) {
    if (this.phase === RoomPhase.Loading) {
      this.settleVideo(now);
      return;
    }
    const settlesAt = this.guessesSettleAt;
    if (settlesAt !== undefined && now >= settlesAt) this.closeRound(now);
  }

  private get guessesSettleAt() {
    if (this.phase !== RoomPhase.Guessing) return undefined;
    const undecided = [...this.players.values()].filter(
      ({ id }) => !this.round?.guesses.get(id)?.isConfirmed,
    );
    const isSomeoneChoosing = undecided.some(({ isOnline }) => isOnline);
    if (isSomeoneChoosing || this.onlinePlayers().length === 0) {
      return undefined;
    }
    const returns = undecided.map((player) =>
      waitFor(player, RoomTiming.dropGraceMs),
    );
    return Math.max(0, ...returns);
  }

  private settleVideo(now: number) {
    const { round } = this;
    if (!round) return;
    const online = this.onlinePlayers();
    if (online.length === 0) return;
    const reports = online.map(({ id }) => round.videoReports.get(id));
    const failed = reports.filter((status) => status === VideoStatus.Failed);
    if (failed.length * 2 >= online.length && this.replaceVideo(round, now)) {
      return;
    }
    const isSettled = reports.every((status) => status !== undefined);
    if (this.phase === RoomPhase.Loading && isSettled) this.startClock(now);
  }

  private canReplaceVideo(round: Round, now: number) {
    const { match } = this;
    if (!match || round.replacements >= MaxReplacementsPerRound) return false;
    const hasGuess = [...round.guesses.values()].some(
      ({ isConfirmed }) => isConfirmed,
    );
    const hasBeenWatched =
      round.startedAt !== undefined &&
      now > round.startedAt + RoomTiming.videoFailureMs;
    const videosLeft = match.pool.length - match.drawn.length;
    const roundsLeft = match.options.rounds - match.rounds.length;
    return !hasGuess && !hasBeenWatched && videosLeft > roundsLeft;
  }

  private replaceVideo(round: Round, now: number) {
    if (!this.canReplaceVideo(round, now)) return false;
    const video = this.drawNext();
    if (!video) return false;
    this.lastId += 1;
    Object.assign(round, {
      id: this.lastId,
      video,
      startSeconds: this.chooseStart(video),
      startedAt: undefined,
      replacements: round.replacements + 1,
    });
    round.guesses.clear();
    round.videoReports.clear();
    this.enter(RoomPhase.Loading, now + RoomTiming.loadingMs);
    return true;
  }

  private drawNext() {
    const { match } = this;
    if (!match) return undefined;
    const video = drawVideo({
      pool: match.pool,
      drawn: match.drawn,
      seenIds: this.seenIds,
      random: this.random,
    });
    if (!video) return undefined;
    this.seenIds.add(video.id);
    match.drawn.push(video);
    return video;
  }

  private chooseStart({ startSeconds: [first, last] }: Video) {
    return first + Math.floor(this.random() * (last - first + 1));
  }

  private takeEmptySeat(key: string, name: string) {
    const seat = [...this.players.values()].find(
      (player) => !player.isOnline && isSameName(player.name, name),
    );
    if (!seat) return undefined;
    this.forgetSeat(seat.id);
    this.seats.set(key, seat.id);
    return seat;
  }

  private removePlayer(id: string) {
    this.players.delete(id);
    this.forgetSeat(id);
  }

  private forgetSeat(id: string) {
    for (const [key, seatId] of this.seats) {
      if (seatId === id) this.seats.delete(key);
    }
  }

  private rememberGuest(key: string) {
    rememberKey(this.guestKeys, key);
    rememberKey(this.knownKeys, key);
  }

  private passIdleHost(now: number) {
    const host = this.players.get(this.hostId);
    if (host?.offlineSince === undefined) return;
    if (now >= waitFor(host, RoomTiming.hostGraceMs)) this.passHost(now);
  }

  private releaseSeats(now: number, keptId = "") {
    for (const player of [...this.players.values()]) {
      if (player.offlineSince === undefined || player.id === keptId) continue;
      if (now < waitFor(player, RoomTiming.lobbySeatMs)) continue;
      this.leave(player.id, now);
      this.removePlayer(player.id);
      if (this.hostId === player.id) this.passHost(now);
    }
  }

  private passHost(now: number) {
    const [next] = this.onlinePlayers();
    if (next) {
      this.hostId = next.id;
      this.addMessage(MessageKind.Host, next.id, "", now);
      return;
    }
    if (!this.players.has(this.hostId)) {
      this.hostId = this.players.keys().next().value ?? "";
    }
  }

  private hasOnlineGuest() {
    return this.onlinePlayers().some(({ id }) => id !== this.hostId);
  }

  private onlinePlayers() {
    return [...this.players.values()].filter(({ isOnline }) => isOnline);
  }

  private noteEmptiness(now: number) {
    if (this.onlinePlayers().length > 0) this.emptySince = undefined;
    else this.emptySince ??= now;
  }

  private nextColor() {
    const taken = new Set([...this.players.values()].map(({ color }) => color));
    let color = 0;
    while (taken.has(color)) color += 1;
    return color;
  }

  private assertPresent(id: string) {
    const player = this.players.get(id);
    assertValid(player && !player.hasLeft, "not-a-player");
  }

  private assertHost(id: string) {
    assertValid(this.hostId === id, "host-only");
  }

  private addMessage(
    kind: MessageKind,
    playerId: string,
    text: string,
    now: number,
  ) {
    const player = this.players.get(playerId);
    if (!player) return;
    this.lastId += 1;
    const { name, emoji } = player;
    this.messages.push({
      id: this.lastId,
      kind,
      playerId,
      name,
      emoji,
      text,
      sentAt: now,
    });
    if (this.messages.length > KeptMessages) this.messages.shift();
  }
}

function rememberKey(keys: Set<string>, key: string) {
  keys.delete(key);
  keys.add(key);
  const [oldest] = keys;
  if (keys.size > KeptGuestKeys && oldest !== undefined) keys.delete(oldest);
}

function waitFor({ offlineSince = 0, hasLeft }: Player, graceMs: number) {
  return hasLeft ? offlineSince : offlineSince + graceMs;
}
