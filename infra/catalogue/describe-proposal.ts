import type { Video } from "~/modules/videos/domain/video";
import type { Proposal } from "./propose-video";

/** Finds this comment again when the issue is edited. */
export const marker = "<!-- mapagaio-add-video -->";

export function describeProposal({
  video,
  proof = "",
  problems,
  doubts,
}: Proposal) {
  if (!video) {
    return [
      marker,
      "## This video needs a change",
      "",
      ...problems.map((problem) => `- ${quote(problem)}`),
      "",
      "Edit the first message of this issue and it is checked again.",
      "",
    ].join("\n");
  }
  return [
    marker,
    `## Ready for a person to look: ${quote(video.id)}`,
    "",
    "| | |",
    "| --- | --- |",
    ...[...describeVideo(video), ["Named in", quote(proof)]].map(
      (cells) => `| ${cells.join(" | ")} |`,
    ),
    "",
    "**To check before the `approved` label:**",
    "",
    `- [ ] The picture is of that place at the [first start](${watch(video, video.startSeconds[0])}), at the [last start](${watch(video, video.startSeconds[1])}) and at [the end](${watch(video, video.endSeconds)})`,
    "- [ ] No caption, map or sign on the screen gives the answer away at once",
    "- [ ] The title or the description names the place, as quoted above",
    "- [ ] The point on the map is the middle of what is filmed",
    "- [ ] The city is written as a player would write it, in both languages",
    ...doubts.map((doubt) => `- [ ] ${doubt}: this could not be looked up`),
    "",
  ].join("\n");
}

function describeVideo(video: Video) {
  const { city, spot, country, lat, lng, radiusKm, evidence } = video;
  const pin = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;
  return [
    ["Video", `${quote(evidence.title)} by ${quote(evidence.channel)}`],
    ["Place", quote([spot, city.en, country].filter(Boolean).join(", "))],
    ["In Portuguese", quote(city["pt-BR"])],
    ["Point", `[${lat}, ${lng}](${pin}), and ${radiusKm} km around it`],
    ["Tags", `${video.continent}, ${video.movement}, ${video.light}`],
  ];
}

function watch({ youtubeId }: Video, seconds: number) {
  return `https://www.youtube.com/watch?v=${youtubeId}&t=${seconds}s`;
}

/** Words of strangers: as code they mention nobody, and link and format nothing. */
function quote(text: string) {
  const plain = text.replace(/[`|\r\n]+/g, " ").trim();
  return plain ? `\`${plain}\`` : "";
}
