import { ApiClient } from "~/client/shared/app/gateways/ApiClient";
import { BrowserAnalyticsGateway } from "~/client/shared/app/gateways/BrowserAnalyticsGateway";
import { BrowserShareGateway } from "~/client/shared/app/gateways/BrowserShareGateway";
import { CookiePrefsGateway } from "~/client/shared/app/gateways/CookiePrefsGateway";
import { container } from "~/client/shared/container";
import { BrowserGameSoundGateway } from "~/modules/rooms/client/app/gateways/BrowserGameSoundGateway";
import { BrowserRoomStreamGateway } from "~/modules/rooms/client/app/gateways/BrowserRoomStreamGateway";
import { BrowserTurnstileGateway } from "~/modules/rooms/client/app/gateways/BrowserTurnstileGateway";
import { StoragePlayerGateway } from "~/modules/rooms/client/app/gateways/StoragePlayerGateway";
import { YouTubeVideoPlayerGateway } from "~/modules/rooms/client/app/gateways/YouTubeVideoPlayerGateway";
import { ApiRoomRepository } from "~/modules/rooms/client/app/repositories/ApiRoomRepository";
import { ApiCatalogueRepository } from "~/modules/videos/client/app/repositories/ApiCatalogueRepository";

export function bootstrapAppContainer() {
  const client = new ApiClient();
  container.register("IAnalyticsGateway", new BrowserAnalyticsGateway());
  container.register("IPrefsGateway", new CookiePrefsGateway());
  container.register("IShareGateway", new BrowserShareGateway());
  container.register(
    "ICatalogueRepository",
    new ApiCatalogueRepository(client),
  );
  container.register("IRoomRepository", new ApiRoomRepository(client));
  container.register("IRoomStreamGateway", new BrowserRoomStreamGateway());
  container.register("ITurnstileGateway", new BrowserTurnstileGateway());
  container.register("IPlayerGateway", new StoragePlayerGateway());
  container.register("IVideoPlayerGateway", new YouTubeVideoPlayerGateway());
  container.register("IGameSoundGateway", new BrowserGameSoundGateway());
}
