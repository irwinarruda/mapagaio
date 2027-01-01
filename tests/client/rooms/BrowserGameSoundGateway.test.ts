import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BrowserGameSoundGateway } from "~/modules/rooms/client/app/gateways/BrowserGameSoundGateway";
import { chimeMs, countdownMs } from "~/tests/support/client-rooms";

const recipes = "~/modules/rooms/client/app/utils/gameSounds";

function createNode() {
  const param = () => ({
    value: 1,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  return {
    gain: param(),
    frequency: param(),
    detune: param(),
    Q: param(),
    connect: vi.fn((to: unknown) => to),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
}

class FakeAudio {
  static opened: FakeAudio[] = [];
  state = "suspended";
  currentTime = 0;
  sampleRate = 100;
  destination = createNode();
  gains: ReturnType<typeof createNode>[] = [];
  tones: ReturnType<typeof createNode>[] = [];
  buffers = 0;
  onstatechange?: () => void;
  wakes: (() => void)[] = [];

  constructor() {
    FakeAudio.opened.push(this);
  }

  resume() {
    return new Promise<void>((resolve) => this.wakes.push(resolve));
  }

  become(state: string) {
    this.state = state;
    this.onstatechange?.();
    if (state === "running") for (const wake of this.wakes) wake();
  }

  createGain() {
    const node = createNode();
    this.gains.push(node);
    return node;
  }

  createOscillator() {
    const node = createNode();
    this.tones.push(node);
    return node;
  }

  createBufferSource() {
    return { ...createNode(), buffer: undefined };
  }

  createBuffer() {
    this.buffers += 1;
    return { getChannelData: () => new Float32Array(1) };
  }

  createBiquadFilter = createNode;
  createConvolver = createNode;
}

let page: EventTarget;

beforeEach(() => {
  vi.useFakeTimers();
  page = new EventTarget();
  FakeAudio.opened = [];
  vi.stubGlobal("document", page);
  vi.stubGlobal("AudioContext", FakeAudio);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock(recipes);
  vi.resetModules();
});

async function openGateway(state = "running") {
  const gateway = new BrowserGameSoundGateway();
  await gateway.load();
  const stopListening = gateway.unlockOnTap();
  page.dispatchEvent(new Event("click"));
  const [audio] = FakeAudio.opened;
  if (!audio) throw new Error("No audio was opened.");
  if (state === "running") audio.become(state);
  return { audio, gateway, stopListening };
}

test.each(["click", "touchend", "keydown"])(
  "a %s wakes the audio, until nobody listens",
  (tap) => {
    const gateway = new BrowserGameSoundGateway();
    const stopListening = gateway.unlockOnTap();
    stopListening();
    page.dispatchEvent(new Event(tap));
    expect(FakeAudio.opened).toHaveLength(0);
    gateway.unlockOnTap();
    page.dispatchEvent(new Event(tap));
    page.dispatchEvent(new Event(tap));
    expect(FakeAudio.opened).toHaveLength(1);
    expect(FakeAudio.opened[0]?.wakes).toHaveLength(2);
  },
);

test("the first sound is as loud as the saved volume from its first moment", async () => {
  const { audio, gateway } = await openGateway();
  await gateway.playStartChime(35);
  const [speaker] = audio.gains;
  expect(speaker?.gain.value).toBe(0.35);
  expect(speaker?.gain.setTargetAtTime).not.toHaveBeenCalled();
});

test("a chime waits for audio that is waking up, and lasts from then", async () => {
  const { audio, gateway } = await openGateway("suspended");
  const playing = gateway.playStartChime(100);
  await vi.advanceTimersByTimeAsync(600);
  expect(audio.tones).toHaveLength(0);
  page.dispatchEvent(new Event("touchend"));
  audio.become("running");
  expect(await playing).toBeGreaterThanOrEqual(chimeMs);
  expect(audio.tones.length).toBeGreaterThan(50);
});

test("the countdown is three beeps and a chord, each on its beat", async () => {
  const { audio, gateway } = await openGateway();
  expect(await gateway.playCountdown(100)).toBe(countdownMs);
  const starts = audio.tones.map(({ start }) => start.mock.calls[0]?.[0]);
  const beats = [0, 0, 0.6, 0.6, 1.2, 1.2, 1.8, 1.8, 1.8];
  expect(starts).toHaveLength(beats.length);
  for (const [index, beat] of beats.entries()) {
    expect(starts[index]).toBeCloseTo(beat + 0.02);
  }
});

test("a chime the audio kept waiting is never heard late", async () => {
  const { audio, gateway } = await openGateway("suspended");
  const playing = gateway.playStartChime(100);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await playing).toBe(0);
  page.dispatchEvent(new Event("click"));
  audio.become("running");
  await vi.advanceTimersByTimeAsync(5_000);
  expect(audio.tones).toHaveLength(0);
});

test("what was playing is gone for good after leaving, or when the phone takes the audio", async () => {
  const { audio, gateway } = await openGateway();
  const [left, taken] = [
    () => gateway.silence(),
    () => audio.become("interrupted"),
  ];
  for (const cut of [left, taken]) {
    const before = audio.gains.length;
    await gateway.playStartChime(100);
    const speaker = audio.gains[before];
    cut?.();
    await vi.advanceTimersByTimeAsync(100);
    expect(speaker?.disconnect).toHaveBeenCalledOnce();
    audio.become("running");
    const after = audio.gains.length;
    gateway.playClockTick(100, 30);
    expect(audio.gains[after]).not.toBe(speaker);
    expect(audio.gains[after]?.connect).toHaveBeenCalledWith(audio.destination);
    gateway.silence();
  }
});

test("a chime still waiting when the player leaves does not start", async () => {
  const { audio, gateway } = await openGateway("suspended");
  const playing = gateway.playStartChime(100);
  gateway.silence();
  audio.become("running");
  expect(await playing).toBe(0);
  expect(audio.tones).toHaveLength(0);
});

test("the ticks share one noise", async () => {
  const { audio, gateway } = await openGateway();
  for (let second = 30; second > 0; second -= 1) {
    gateway.playClockTick(100, second);
  }
  expect(audio.buffers).toBe(1);
});

test("sounds that did not load are asked for again, once at a time", async () => {
  const fetchRecipes = vi.fn(() => {
    throw new Error("offline");
  });
  vi.resetModules();
  vi.doMock(recipes, fetchRecipes);
  const { audio, gateway } = await openGateway();
  expect(await gateway.playStartChime(100)).toBe(0);
  const failures = fetchRecipes.mock.calls.length;
  expect(failures).toBeGreaterThan(0);
  vi.doUnmock(recipes);
  gateway.playClockTick(100, 30);
  gateway.playClockTick(100, 29);
  expect(audio.tones).toHaveLength(0);
  await vi.waitFor(() => {
    gateway.playClockTick(100, 28);
    expect(audio.tones.length).toBeGreaterThan(0);
  });
});
