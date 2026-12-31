import type { SchedulerGateway } from "~/modules/rooms/server/gateways/scheduler";
import { RoomRepository } from "~/modules/rooms/server/repositories/room.repository";
import {
  RoomService,
  type RoomServiceOptions,
} from "~/modules/rooms/server/services/room.service";
import { VideoRepository } from "~/modules/videos/server/repositories/video.repository";
import { VideoService } from "~/modules/videos/server/services/video.service";
import type { AnalyticsGateway } from "~/server/shared/gateways/analytics";
import type { LoggerGateway } from "~/server/shared/gateways/logger";
import type { TurnstileGateway } from "~/server/shared/gateways/turnstile";
import { RateLimiter } from "~/server/shared/http/utils/rate-limiter";

export type ServerGateways = {
  analytics: AnalyticsGateway;
  logger: LoggerGateway;
  scheduler: SchedulerGateway;
  turnstile: TurnstileGateway;
};

export type ServerOptions = RoomServiceOptions & {
  postHogToken?: string;
  turnstileSiteKey?: string;
};

export function createServer(
  { analytics, logger, scheduler, turnstile }: ServerGateways,
  { postHogToken, turnstileSiteKey = "", ...roomOptions }: ServerOptions,
) {
  const videos = new VideoService(new VideoRepository());
  const rooms = new RoomService(
    new RoomRepository(),
    videos,
    scheduler,
    analytics,
    roomOptions,
  );
  return {
    logger,
    limiter: new RateLimiter(roomOptions.clock),
    postHogToken,
    turnstile,
    turnstileSiteKey,
    services: { videos, rooms },
  };
}

export type Server = ReturnType<typeof createServer>;
