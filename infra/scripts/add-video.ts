import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { describeProposal } from "~/infra/catalogue/describe-proposal";
import { type Proposal, proposeVideo } from "~/infra/catalogue/propose-video";
import {
  Options,
  Questions,
  readAnswers,
  readIssue,
} from "~/infra/catalogue/questions";
import { lookUpPlace, lookUpVideo } from "~/infra/catalogue/sources";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";

const CatalogueFile = "src/modules/videos/server/repositories/videos.json";
const TextOption = { type: "string" } as const;
const FlagOption = { type: "boolean" } as const;

const { values } = parseArgs({
  options: {
    video: TextOption,
    place: TextOption,
    city: TextOption,
    cityInPortuguese: TextOption,
    continent: TextOption,
    movement: TextOption,
    light: TextOption,
    reach: TextOption,
    from: TextOption,
    to: TextOption,
    proof: TextOption,
    issue: TextOption,
    comment: TextOption,
    check: FlagOption,
    help: FlagOption,
  },
});

function writeHelp() {
  const questions = Object.entries(Questions).map(([name, label]) => {
    const options = new Map<string, object>(Object.entries(Options)).get(name);
    const choices = options ? Object.keys(options) : [];
    return [
      `  --${name.padEnd(16)} ${label}`,
      ...choices.map((choice) => `${" ".repeat(21)}"${choice}"`),
    ].join("\n");
  });
  return `Adds a video to ${CatalogueFile}.\n\n${questions.join("\n")}

  --check            Only says what it would add
  --issue            Reads the answers from the text of a GitHub issue, in a file
  --comment          Writes the answer to that issue in a file`;
}

async function propose(): Promise<Proposal> {
  const raw = values.issue
    ? readIssue(readFileSync(values.issue, "utf8"))
    : values;
  const { answers, problems } = readAnswers(raw);
  if (!answers) return { problems, doubts: [] };
  const [video, place] = await Promise.all([
    lookUpVideo(answers.video),
    lookUpPlace(answers.place),
  ]);
  const catalogue = new VideoRepository().listVideos();
  return proposeVideo(answers, { video, place }, catalogue);
}

function save(video: NonNullable<Proposal["video"]>) {
  // As it is in the file: the repository would write every entry in its own order.
  const written: unknown[] = JSON.parse(readFileSync(CatalogueFile, "utf8"));
  const videos = [...written, video];
  writeFileSync(CatalogueFile, `${JSON.stringify(videos, undefined, 2)}\n`);
  run("bunx", "--no-install", "biome", "format", "--write", CatalogueFile);
  run(process.execPath, "infra/scripts/report-catalogue.ts");
}

function run(command: string, ...args: string[]) {
  const { status } = spawnSync(command, args, { stdio: "inherit" });
  if (status !== 0) throw new Error(`${args.join(" ")} failed.`);
}

if (values.help || Object.keys(values).length === 0) {
  console.log(writeHelp());
} else {
  const proposal = await propose();
  const { video, problems, doubts } = proposal;
  if (values.comment) writeFileSync(values.comment, describeProposal(proposal));
  for (const problem of problems) console.error(`✗ ${problem}`);
  for (const doubt of doubts) console.warn(`? ${doubt}: could not look it up`);
  if (video) {
    console.log(JSON.stringify(video, undefined, 2));
    if (!values.check) save(video);
    console.log(values.check ? "✓ It can be added." : `✓ Added ${video.id}.`);
  } else {
    process.exitCode = 1;
  }
}
