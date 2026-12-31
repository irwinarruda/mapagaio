import { groupVideos } from "~/modules/videos/contracts/http/catalogue-view";
import {
  matchesFilter,
  type VideoFilter,
} from "~/modules/videos/domain/video-filter";
import type { VideoRepository } from "~/modules/videos/server/repositories/video.repository";

export class VideoService {
  constructor(private readonly videos: Pick<VideoRepository, "listVideos">) {}

  findVideos(filter: VideoFilter) {
    return this.videos
      .listVideos()
      .filter((video) => matchesFilter(video, filter));
  }

  summarize() {
    return groupVideos(this.videos.listVideos());
  }
}
