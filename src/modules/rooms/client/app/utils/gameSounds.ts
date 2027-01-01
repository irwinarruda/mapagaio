export type Cue = {
  audio: BaseAudioContext;
  out: AudioNode;
  at: number;
};

export type Opening = {
  volume: number;
  seconds: number;
  echoSeconds: number;
  play(hall: Cue): void;
};

type Shape = {
  delay?: number;
  attack?: number;
  hold?: number;
  fade: number;
  level: number;
};

type Glide = Shape & { from: number; to?: number };
type Tone = Glide & { wave?: OscillatorType };
type Chord = Shape & { notes: number[]; brightness: number; tremble?: number };
type Bell = { delay: number; note: number; fade: number; level: number };
type Tick = { lift: number; level: number };

const LeadSeconds = 0.02;
const Silence = 0.0001;
const UrgentSeconds = 10;
const FinalSeconds = 5;
const BeepSeconds = 0.6;
const BeepLevels = [0.7, 0.8, 0.9];
const HallShare = 0.45;
const TickVolume = 0.7;

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

export const StartChime = {
  volume: 0.38,
  seconds: 4.2,
  echoSeconds: 2.4,
  play(hall: Cue) {
    for (let echo = 0; echo < 4; echo += 1) {
      for (const [index, note] of [5, 8, 12, 17].entries()) {
        strikeBell(hall, {
          delay: echo * 0.4 + index * 0.1,
          note,
          fade: 0.9,
          level: 0.3 * 0.6 ** echo,
        });
      }
    }
    hitDrum(hall, 0, 0.6);
    playChord(hall, {
      notes: [-19, -12, -7, -4, 0],
      brightness: 2200,
      tremble: 0.35,
      attack: 1.5,
      hold: 0.2,
      fade: 0.3,
      level: 0.11,
    });
    hitDrum(hall, 1.8, 0.9);
    playChord(hall, {
      notes: [-19, -12, -7, -3, 0, 5],
      brightness: 3600,
      delay: 1.8,
      hold: 0.5,
      fade: 1.7,
      level: 0.12,
    });
    for (const [index, note] of [12, 17, 21, 24].entries()) {
      strikeBell(hall, {
        delay: 1.8 + index * 0.1,
        note,
        fade: 1.8,
        level: 0.28,
      });
    }
  },
};

export const Countdown = {
  volume: 0.19,
  seconds: 2.7,
  echoSeconds: 0.9,
  play(hall: Cue) {
    for (const [index, level] of BeepLevels.entries()) {
      const delay = index * BeepSeconds;
      const beep = { delay, attack: 0.025, hold: 0.09, fade: 0.32 };
      playTone(hall, { ...beep, from: toPitch(0), level });
      playTone(hall, { ...beep, from: toPitch(12), level: level * 0.14 });
    }
    const delay = BeepLevels.length * BeepSeconds;
    for (const [note, level] of [
      [5, 0.72],
      [9, 0.2],
      [17, 0.16],
    ] as const) {
      playTone(hall, {
        delay,
        attack: 0.03,
        hold: 0.16,
        fade: 0.7,
        from: toPitch(note),
        level,
      });
    }
  },
};

export function playOpening(
  audio: BaseAudioContext,
  speaker: AudioNode,
  { volume, seconds, echoSeconds, play }: Opening,
) {
  const cue = openCue(audio, speaker, volume);
  const { hall, nodes } = openHall(cue, echoSeconds);
  play(hall);
  const silentAfter = LeadSeconds + seconds + echoSeconds;
  setTimeout(() => {
    for (const node of [...nodes, cue.out]) node.disconnect();
  }, silentAfter * 1000);
  return seconds * 1000;
}

export function playClockTick(
  audio: BaseAudioContext,
  speaker: AudioNode,
  secondsLeft: number,
) {
  const cue = openCue(audio, speaker, TickVolume);
  tickMetal(cue, chooseTick(secondsLeft));
}

function openCue(
  audio: BaseAudioContext,
  speaker: AudioNode,
  volume: number,
): Cue {
  const out = audio.createGain();
  out.gain.value = volume;
  out.connect(speaker);
  return { audio, out, at: audio.currentTime + LeadSeconds };
}

function chooseTick(secondsLeft: number): Tick {
  const isBetweenSeconds = !Number.isInteger(secondsLeft);
  if (isBetweenSeconds) return { lift: 1.12, level: 0.35 };
  const lift = secondsLeft % 2 === 1 ? 0.84 : 1;
  if (secondsLeft <= FinalSeconds) return { lift, level: 1 };

  return { lift, level: secondsLeft <= UrgentSeconds ? 0.85 : 0.7 };
}

function tickMetal(cue: Cue, { lift, level }: Tick) {
  for (const [later, strength] of [
    [0, 1],
    [0.06, 0.3],
  ] as const) {
    const click = { delay: later, attack: 0.002 };
    const loud = level * strength;
    for (const [pitch, share, fade] of [
      [1240, 0.4, 0.16],
      [2010, 0.28, 0.12],
      [3170, 0.14, 0.08],
      [410, 0.3, 0.14],
    ] as const) {
      const from = pitch * lift;
      playTone(cue, {
        ...click,
        from,
        hold: 0.035,
        fade,
        level: share * loud,
      });
    }
    playNoise(cue, { ...click, from: 5200, fade: 0.04, level: 0.25 * loud });
  }
}

function openHall({ audio, out, at }: Cue, seconds: number) {
  const length = audio.sampleRate * seconds;
  const echoes = audio.createBuffer(2, length, audio.sampleRate);
  for (const channel of [0, 1]) {
    fillNoise(echoes.getChannelData(channel), (share) => (1 - share) ** 4);
  }
  const room = audio.createConvolver();
  const wet = audio.createGain();
  const dry = audio.createGain();
  room.buffer = echoes;
  wet.gain.value = HallShare;
  dry.connect(out);
  dry.connect(room).connect(wet).connect(out);
  return { hall: { audio, out: dry, at }, nodes: [dry, room, wet] };
}

function hitDrum(cue: Cue, delay: number, level: number) {
  playTone(cue, { delay, from: 170, to: 62, fade: 0.8, level: 0.32 * level });
  playTone(cue, {
    delay,
    wave: "triangle",
    from: 340,
    to: 150,
    fade: 0.4,
    level: 0.32 * level,
  });
  playNoise(cue, {
    delay,
    from: 1400,
    to: 500,
    fade: 0.12,
    level: 0.35 * level,
  });
}

function strikeBell(cue: Cue, { delay, note, fade, level }: Bell) {
  for (const [ratio, share] of [
    [1, 1],
    [2, 0.45],
    [3, 0.22],
    [5.4, 0.1],
  ] as const) {
    const from = toPitch(note) * ratio;
    playTone(cue, { delay, from, fade: fade / ratio, level: level * share });
  }
}

function playChord(
  cue: Cue,
  { notes, brightness, tremble = 0, ...shape }: Chord,
) {
  const { audio, at } = cue;
  const { delay = 0, attack = 0.012, hold = 0, fade } = shape;
  const start = at + delay;
  const end = start + attack + hold + fade;
  const tone = audio.createBiquadFilter();
  tone.frequency.setValueAtTime(brightness / 4, start);
  tone.frequency.exponentialRampToValueAtTime(
    brightness,
    start + attack + 0.03,
  );
  tone.frequency.exponentialRampToValueAtTime(brightness / 3, end);
  const sway = audio.createGain();
  sway.gain.value = 1 - tremble / 2;
  tone.connect(sway);
  const bow = audio.createOscillator();
  const depth = audio.createGain();
  bow.frequency.value = 11;
  depth.gain.value = tremble / 2;
  bow.connect(depth).connect(sway.gain);
  const players = notes.flatMap((note) =>
    [-7, 7].map((detune) => {
      const player = audio.createOscillator();
      player.type = "sawtooth";
      player.frequency.value = toPitch(note);
      player.detune.value = detune;
      player.connect(tone);
      return player;
    }),
  );
  playShaped(cue, { ...shape, attack }, [bow, ...players], sway);
}

function playTone(cue: Cue, { wave = "sine", from, to, ...shape }: Tone) {
  const tone = cue.audio.createOscillator();
  tone.type = wave;
  glide(cue, tone.frequency, { from, to, ...shape });
  playShaped(cue, shape, [tone], tone);
}

function playNoise(cue: Cue, { from, to, ...shape }: Glide) {
  const { audio } = cue;
  const noise = audio.createBufferSource();
  noise.buffer = noises.get(audio) ?? createNoise(audio);
  noise.loop = true;
  const band = audio.createBiquadFilter();
  band.type = "bandpass";
  noise.connect(band);
  glide(cue, band.frequency, { from, to, ...shape });
  playShaped(cue, shape, [noise], band);
}

function createNoise(audio: BaseAudioContext) {
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  fillNoise(noise.getChannelData(0), () => 1);
  noises.set(audio, noise);
  return noise;
}

function glide(
  { at }: Cue,
  pitch: AudioParam,
  { delay = 0, attack = 0.005, hold = 0, fade, from, to = from }: Glide,
) {
  const start = at + delay;
  pitch.setValueAtTime(from, start);
  pitch.exponentialRampToValueAtTime(to, start + attack + hold + fade);
}

function playShaped(
  { audio, out, at }: Cue,
  { delay = 0, attack = 0.005, hold = 0, fade, level }: Shape,
  sources: (OscillatorNode | AudioBufferSourceNode)[],
  voice: AudioNode,
) {
  const start = at + delay;
  const peak = start + attack;
  const end = peak + hold + fade;
  const envelope = audio.createGain();
  const { gain } = envelope;
  voice.connect(envelope).connect(out);
  gain.setValueAtTime(0, start);
  gain.linearRampToValueAtTime(level, peak);
  gain.setValueAtTime(level, peak + hold);
  gain.exponentialRampToValueAtTime(Silence, end);
  for (const source of sources) {
    if ("buffer" in source) source.start(start, Math.random());
    else source.start(start);
    source.stop(end);
    source.onended = () => envelope.disconnect();
  }
}

function fillNoise(
  samples: Float32Array,
  readStrength: (share: number) => number,
) {
  for (let index = 0; index < samples.length; index += 1) {
    const strength = readStrength(index / samples.length);
    samples[index] = (Math.random() * 2 - 1) * strength;
  }
}

function toPitch(note: number) {
  return 440 * 2 ** (note / 12);
}
