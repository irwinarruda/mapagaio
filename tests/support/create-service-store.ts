import { create } from "zustand";
import { composeServices } from "~/client/libs/zustand/composeServices";
import { createAnalyticsService } from "~/client/shared/app/services/AnalyticsService";
import { createPrefsService } from "~/client/shared/app/services/PrefsService";
import { createShareService } from "~/client/shared/app/services/ShareService";
import type { AppServices, ServiceCreator } from "~/client/shared/stores/app";
import { createGameSoundService } from "~/modules/rooms/client/app/services/GameSoundService";
import { createPlayerService } from "~/modules/rooms/client/app/services/PlayerService";
import { createRoomService } from "~/modules/rooms/client/app/services/RoomService";
import { createVideoService } from "~/modules/rooms/client/app/services/VideoService";
import { createCatalogueService } from "~/modules/videos/client/app/services/CatalogueService";

export function createServiceStore(
  ...services: ServiceCreator<Partial<AppServices>>[]
) {
  return create<AppServices>()(
    (set, get) =>
      composeServices(
        ...services.map((createService) => createService(set, get)),
      ) as AppServices,
  );
}

export function createAppStore() {
  return createServiceStore(
    createAnalyticsService,
    createPrefsService,
    createShareService,
    createCatalogueService,
    createPlayerService,
    createRoomService,
    createVideoService,
    createGameSoundService,
  );
}
