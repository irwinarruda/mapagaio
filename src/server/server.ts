import type { SchedulerGateway } from "~/modules/rooms/server/gateways/scheduler";
import { RoomRepository } from "~/modules/rooms/server/repositories/room.repository";
import {
  RoomService,
  type RoomServiceOptions,
} from "~/modules/rooms/server/services/room.service";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";
import { VideoService } from "~/modules/videos/server/services/video.service";
import type { LoggerGateway } from "~/server/shared/gateways/logger";
import { RateLimiter } from "~/server/shared/http/utils/rate-limiter";

export interface ServerGateways {
  logger: LoggerGateway;
  scheduler: SchedulerGateway;
}

export function createServer(
  { logger, scheduler }: ServerGateways,
  options: RoomServiceOptions,
) {
  const videos = new VideoService(new VideoRepository());
  const rooms = new RoomService(
    new RoomRepository(),
    videos,
    scheduler,
    options,
  );
  return {
    logger,
    limiter: new RateLimiter(options.clock),
    services: { videos, rooms },
  };
}

export type Server = ReturnType<typeof createServer>;
