import { readFileSync } from "node:fs";
import { describeProposal } from "~/infra/catalogue/describe-proposal";
import { proposeVideo } from "~/infra/catalogue/propose-video";
import {
  Options,
  Questions,
  readAnswers,
  readIssue,
} from "~/infra/catalogue/questions";
import type { PlaceFacts, VideoFacts } from "~/infra/catalogue/sources";
import { Continent } from "~/modules/videos/domain/continent";
import { Light, Movement } from "~/modules/videos/domain/video-kind";
import { createVideo } from "~/tests/support/rooms";

const form = readFileSync(".github/ISSUE_TEMPLATE/add-video.yml", "utf8");

const filled = {
  video: "https://www.youtube.com/watch?v=abcdefghijk&t=10s",
  place: "https://www.openstreetmap.org/way/42#map=18/-8.01/-34.85",
  city: "Olinda",
  cityInPortuguese: "_No response_",
  continent: "South America",
  movement: "Walking",
  light: "Day",
  reach: "2 km: a neighborhood",
  from: "2:30",
  to: "1:02:30",
  proof: "Walking in\nOlinda",
};

const address = { city: "Olinda", country_code: "br" };
const place: PlaceFacts = {
  en: {
    lat: -8.0123456,
    lon: -34.85,
    name: "Hill of Sé",
    display_name: "Hill of Sé, Olinda, Brazil",
    address,
    namedetails: { name: "Alto da Sé" },
  },
  "pt-BR": {
    lat: -8.0123456,
    lon: -34.85,
    name: "Alto da Sé",
    display_name: "Alto da Sé, Olinda, Brasil",
    address,
  },
};
const video: VideoFacts = {
  title: "Olinda on foot",
  channel: "Someone",
  isPlayable: true,
  lengthSeconds: 4_000,
};

function writeIssue(answers: Record<string, string>) {
  return Object.entries(Questions)
    .map(([key, label]) => `### ${label}\n\n${answers[key]}`)
    .join("\n\n");
}

function propose(
  change: Partial<typeof filled> = {},
  facts: Parameters<typeof proposeVideo>[1] = { video, place },
  catalogue = [createVideo({ id: "other" })],
) {
  const issue = readIssue(writeIssue({ ...filled, ...change }));
  const { answers, problems } = readAnswers(issue);
  if (!answers) return { problems, doubts: [], video: undefined };
  return proposeVideo(answers, facts, catalogue);
}

describe("the form on GitHub", () => {
  const blocks = form.split(/\n {2}- type: /).slice(1);

  test("asks every question the script reads, under the same label", () => {
    const labels = blocks.flatMap((block) => {
      const [, label] = /\n {6}label: (.+)/.exec(block) ?? [];
      return label ? [label] : [];
    });
    expect(labels).toEqual([...Object.values(Questions), "Before you send it"]);
  });

  test("offers the tags the game has, all of them and no other", () => {
    for (const [question, options] of Object.entries(Options)) {
      const block = blocks.find((text) => text.includes(`id: ${question}\n`));
      const offered = [...(block ?? "").matchAll(/\n {8}- "?([^"\n]+)"?/g)];
      expect(offered.map(([, label]) => label)).toEqual(Object.keys(options));
    }
    expect(Object.values(Options.continent)).toEqual(Object.values(Continent));
    expect(Object.values(Options.movement)).toEqual(Object.values(Movement));
    expect(Object.values(Options.light)).toEqual(Object.values(Light));
  });
});

describe("a suggestion", () => {
  test("becomes an entry, with what was looked up", () => {
    expect(propose().video).toEqual({
      id: "br-olinda-1",
      youtubeId: "abcdefghijk",
      continent: "south-america",
      country: "BR",
      city: { en: "Olinda", "pt-BR": "Olinda" },
      spot: "Alto da Sé",
      lat: -8.01235,
      lng: -34.85,
      radiusKm: 2,
      movement: "walking",
      light: "day",
      startSeconds: [150, 1950],
      endSeconds: 3750,
      evidence: {
        title: "Olinda on foot",
        channel: "Someone",
        place: "Hill of Sé, Olinda, Brazil",
        osm: "W42",
      },
    });
  });

  test("shows the words that name the place to the reviewer, and stores none", () => {
    const proposal = propose({ proof: "Filmed at\nthe top of the hill" });
    expect(describeProposal(proposal)).toContain(
      "| Named in | `Filmed at the top of the hill` |",
    );
    expect(JSON.stringify(proposal.video)).not.toContain("Filmed at");
  });

  test.each([
    ["video", "https://example.com/watch?v=abcdefghijk", "YouTube link"],
    ["place", "https://www.openstreetmap.org/#map=5/1/2", "/node/, /way/"],
    ["continent", "Atlantis", '"Atlantis" is not one of these'],
    ["from", "soon", '"soon" is not a time'],
    ["from", "0:00", "leave the intro out"],
    ["to", `${"9".repeat(400)}:00`, "is not a time"],
    ["city", "a".repeat(81), "Keep it under 80 letters"],
    ["to", "3:00", "at least 2 minutes after"],
    ["to", "2:00:00", "the video ends before that"],
    ["continent", "Europe", "the catalogue has BR in south-america"],
    ["proof", "", "What names the place: not answered"],
  ])("with %s as %s is told why not", (question, answer, problem) => {
    const { video: entry, problems } = propose({ [question]: answer });
    expect(entry).toBeUndefined();
    expect(problems.join("\n")).toContain(problem);
  });

  test("has no spot when the place has no name", () => {
    const unnamed = { ...place.en, name: "", namedetails: {} };
    const entry = propose({}, { video, place: { ...place, en: unnamed } });
    expect(entry.video).toBeDefined();
    expect(entry.video).not.toHaveProperty("spot");
  });

  test("is refused when the video or the place is not there, or is there already", () => {
    expect(propose({}, { place }).problems[0]).toContain("no such video");
    expect(propose({}, { video }).problems[0]).toContain("no such place");
    const blocked = { ...video, isPlayable: false };
    expect(propose({}, { video: blocked, place }).problems[0]).toContain(
      "does not let other sites play it",
    );
    const known = createVideo({ id: "br-olinda-1", youtubeId: "abcdefghijk" });
    expect(propose({}, { video, place }, [known]).problems[0]).toContain(
      "already, as br-olinda-1",
    );
    const nowhere = { ...place, en: { ...place.en, address: {} } };
    expect(propose({}, { video, place: nowhere }).problems[0]).toContain(
      "it is in no country",
    );
  });

  test("takes the next number of its city, and is far from no namesake", () => {
    const olinda = { city: { en: "Olinda", "pt-BR": "Olinda" }, lng: -34.85 };
    const near = createVideo({ id: "br-olinda-1", ...olinda, lat: -8 });
    expect(propose({}, undefined, [near]).video?.id).toBe("br-olinda-2");
    const far = createVideo({ id: "br-olinda-1", ...olinda, lat: -20 });
    expect(propose({}, undefined, [far]).problems[0]).toContain("it is far");
  });

  test("finds the Portuguese of its city, unless someone knows better", () => {
    const translate = (english: string, portuguese: string) => ({
      en: { ...place.en, address: { ...address, city: english } },
      "pt-BR": { ...place["pt-BR"], address: { ...address, city: portuguese } },
    });
    const london = translate("London", "Londres");
    const nameCity = (...input: Parameters<typeof propose>) =>
      propose(...input).video?.city["pt-BR"];
    expect(nameCity({ city: "London" }, { video, place: london })).toBe(
      "Londres",
    );
    const district = translate("Chuo", "中央区");
    expect(nameCity({ city: "Tokyo" }, { video, place: district })).toBe(
      "Tokyo",
    );
    const tokyo = { en: "Tokyo", "pt-BR": "Tóquio" };
    expect(
      nameCity({ city: "Tokyo" }, { video, place: district }, [
        createVideo({ id: "jp-tokyo-1", country: "JP", city: tokyo }),
      ]),
    ).toBe("Tóquio");
    expect(
      nameCity(
        { city: "Tokyo", cityInPortuguese: "Tóquio" },
        { video, place: district },
      ),
    ).toBe("Tóquio");
  });

  test("leaves what could not be looked up to whoever reviews", () => {
    const unsure = {
      ...video,
      isPlayable: undefined,
      lengthSeconds: undefined,
    };
    const proposal = propose({}, { video: unsure, place });
    expect(proposal.video).toBeDefined();
    expect(proposal.doubts).toHaveLength(2);
    expect(describeProposal(proposal)).toContain("this could not be looked up");
  });

  test("cannot make the comment mention, link or run anything", () => {
    const nasty =
      "`@everyone` | [here](https://evil.example)\n### Continent\n\nEurope";
    const issue = readIssue(writeIssue({ ...filled, proof: nasty }));
    expect(issue.continent).toBe("South America");
    const comment = describeProposal(
      propose({ proof: nasty }, { video: { ...video, title: nasty }, place }),
    );
    const outside = comment.replace(/`[^`\n]*`/g, "");
    expect(outside).not.toMatch(/@everyone|evil/);
  });
});

test("the workflow never puts the words of an issue in a command", () => {
  const workflow = readFileSync(".github/workflows/add-video.yaml", "utf8");
  const uses = workflow
    .split("\n")
    .filter((line) => /github\.event\.issue\.(?:body|title)/.test(line));
  expect(uses.length).toBeGreaterThan(0);
  for (const line of uses) expect(line.trim()).toMatch(/^BODY: \$\{\{/);
});
