import { writeFileSync } from "node:fs";
import { Continent } from "~/modules/videos/domain/continent";
import type { Video } from "~/modules/videos/domain/video";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";

const videos = new VideoRepository().listVideos();
const countryName = new Intl.DisplayNames(["en"], { type: "region" });

function row(cells: (string | number)[]) {
  const safe = cells.map((cell) =>
    String(cell).replace(/\s+/g, " ").replaceAll("|", "\\|"),
  );
  return `| ${safe.join(" | ")} |`;
}

function table(head: string[], rows: (string | number)[][]) {
  return [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n");
}

function count(isCounted: (video: Video) => boolean) {
  return videos.filter(isCounted).length;
}

const continents = Object.values(Continent).map((continent) => {
  const inside = videos.filter((video) => video.continent === continent);
  const countries = new Set(inside.map(({ country }) => country));
  return [continent, inside.length, countries.size];
});
const kinds = [
  ...Map.groupBy(videos, ({ movement, light }) => `${movement}, ${light}`),
].map(([kind, group]) => [kind, group.length]);
const list = videos
  .toSorted((one, other) => one.id.localeCompare(other.id))
  .map(({ id, youtubeId, city, spot, country, lat, lng, evidence }) => [
    id,
    `[${youtubeId}](https://www.youtube.com/watch?v=${youtubeId})`,
    `${[spot, city.en].filter(Boolean).join(", ")}, ${countryName.of(country)}`,
    `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    evidence.osm,
  ]);

writeFileSync(
  "docs/catalogue-report.md",
  `# Catalogue report

Written by \`bun run catalogue:report\` from \`videos.json\`. Do not edit.

${videos.length} videos in ${new Set(videos.map(({ country }) => country)).size} countries, ${count(({ country }) => country === "BR")} of them in Brazil.

${table(["Continent", "Videos", "Countries"], continents)}

${table(["Kind", "Videos"], kinds)}

## Every video

${table(["Id", "Video", "Place", "Coordinates", "OpenStreetMap"], list)}
`,
);
