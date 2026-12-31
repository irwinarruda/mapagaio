import { z } from "zod";
import { Continent } from "~/modules/videos/domain/continent";
import { Light, Movement } from "~/modules/videos/domain/video-kind";

/**
 * What only a person can tell about a video. Everything else is looked up.
 * `.github/ISSUE_TEMPLATE/add-video.yml` asks these same questions, under these
 * same labels and options, and a test compares the two.
 */
export const Questions = {
  video: "YouTube link",
  place: "OpenStreetMap link",
  city: "City",
  cityInPortuguese: "City in Portuguese",
  continent: "Continent",
  movement: "Kind of video",
  light: "Time of day",
  reach: "Reach",
  from: "Starts at",
  to: "Ends at",
  proof: "What names the place",
} as const;
export type Question = keyof typeof Questions;

const OptionalQuestions: readonly string[] = [
  "cityInPortuguese",
] satisfies Question[];

export const Options = {
  continent: {
    "South America": Continent.SouthAmerica,
    "North America": Continent.NorthAmerica,
    Europe: Continent.Europe,
    Asia: Continent.Asia,
    Africa: Continent.Africa,
    Oceania: Continent.Oceania,
  },
  movement: {
    Walking: Movement.Walking,
    Driving: Movement.Driving,
    Drone: Movement.Drone,
  },
  light: { Day: Light.Day, Night: Light.Night },
  reach: {
    "1 km: a square, a street or a beach": 1,
    "2 km: a neighborhood": 2,
    "5 km: a whole town": 5,
    "10 km: a long drive or a flight": 10,
  },
} as const;

const OsmLetters = new Map([
  ["node", "N"],
  ["way", "W"],
  ["relation", "R"],
]);

/** Takes the whole option, or what comes before its colon: "2 km". */
function choose<Choice>(options: Record<string, Choice>) {
  return z.string().transform((typed, context) => {
    const wanted = typed.toLowerCase();
    const found = Object.entries(options).find(([label]) =>
      [label, label.split(":")[0]].some(
        (name) => name?.toLowerCase() === wanted,
      ),
    );
    if (found) return found[1];
    const known = Object.keys(options).join("; ");
    context.addIssue(`"${typed}" is not one of these: ${known}`);
    return z.NEVER;
  });
}

const CityName = z.string().max(80, "Keep it under 80 letters");

const Time = z.string().transform((text, context) => {
  if (/^\d{1,3}(:[0-5]\d){1,2}$/.test(text)) {
    return text
      .split(":")
      .reduce((seconds, part) => seconds * 60 + Number(part), 0);
  }
  context.addIssue(`"${text}" is not a time, like 5:30 or 1:05:30`);
  return z.NEVER;
});

export const Answers = z.object({
  video: z.string().transform((link, context) => {
    const [, id] =
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})(?![\w-])/.exec(
        link,
      ) ?? [];
    if (id) return id;
    context.addIssue("That is not the link of a YouTube video");
    return z.NEVER;
  }),
  place: z.string().transform((link, context) => {
    const [, kind = "", number] =
      /openstreetmap\.org\/(node|way|relation)\/(\d+)/.exec(link) ?? [];
    const letter = OsmLetters.get(kind);
    if (letter) return `${letter}${number}`;
    context.addIssue(
      "Open the place on openstreetmap.org and copy a link with /node/, /way/ or /relation/ in it",
    );
    return z.NEVER;
  }),
  city: CityName,
  cityInPortuguese: CityName.default(""),
  continent: choose(Options.continent),
  movement: choose(Options.movement),
  light: choose(Options.light),
  reach: choose<number>(Options.reach),
  from: Time,
  to: Time,
  proof: z.string().max(1_000, "Keep it under 1,000 letters"),
});
export type Answers = z.output<typeof Answers>;

const NoAnswer = "_No response_";

/** GitHub writes each answer of a form under a heading with its label. */
export function readIssue(body: string) {
  const answers = new Map<string, string>();
  const [, ...sections] = `\n${body.replaceAll("\r\n", "\n")}`.split(/\n### /);
  for (const section of sections) {
    const [label = "", ...lines] = section.split("\n");
    const answer = lines.join("\n").trim();
    if (!answers.has(label.trim()) && answer !== NoAnswer) {
      answers.set(label.trim(), answer);
    }
  }
  return Object.fromEntries(
    Object.entries(Questions).map(([question, label]) => [
      question,
      answers.get(label) ?? "",
    ]),
  );
}

export function readAnswers(raw: Record<string, unknown>) {
  const missing = Object.entries(Questions).filter(
    ([question]) => !raw[question] && !OptionalQuestions.includes(question),
  );
  if (missing.length > 0) {
    return { problems: missing.map(([, label]) => `${label}: not answered`) };
  }
  const parsed = Answers.safeParse(raw);
  if (parsed.success) return { answers: parsed.data, problems: [] };
  return {
    problems: parsed.error.issues.map(({ path, message }) => {
      const question = path[0] as Question;
      return `${Questions[question]}: ${message}`;
    }),
  };
}
