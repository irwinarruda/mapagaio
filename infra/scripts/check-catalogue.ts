import { findListing } from "~/infra/catalogue/sources";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";

const parallel = 8;
const videos = new VideoRepository().listVideos();
const problems: string[] = [];

async function check(youtubeId: string) {
  const listing = await findListing(youtubeId);
  return listing ? undefined : "gone, or other sites may not play it";
}

const queue = [...videos];
async function work() {
  for (let video = queue.pop(); video; video = queue.pop()) {
    const problem = await check(video.youtubeId).catch(String);
    if (problem) problems.push(`${video.id} (${video.youtubeId}): ${problem}`);
  }
}
await Promise.all(Array.from({ length: parallel }, work));

for (const problem of problems.toSorted()) console.error(`✗ ${problem}`);
console.log(
  `${videos.length - problems.length} of ${videos.length} are up and open to other sites.`,
);
if (problems.length > 0) process.exitCode = 1;
