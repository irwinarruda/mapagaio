import { z } from "zod/mini";
import { Video } from "~/modules/videos/domain/video";
import videos from "./videos.json";

export class VideoRepository {
  private readonly videos = z.array(Video).parse(videos);

  listVideos(): readonly Video[] {
    return this.videos;
  }
}
