import { BrowserAnalyticsGateway } from "~/client/shared/app/gateways/BrowserAnalyticsGateway";
import { BrowserShareGateway } from "~/client/shared/app/gateways/BrowserShareGateway";
import { CookiePrefsGateway } from "~/client/shared/app/gateways/CookiePrefsGateway";
import { container } from "~/client/shared/container";
import { BrowserGameSoundGateway } from "~/modules/rooms/client/app/gateways/BrowserGameSoundGateway";
import { StoragePlayerGateway } from "~/modules/rooms/client/app/gateways/StoragePlayerGateway";
import { TestRoomStreamGateway } from "~/modules/rooms/client/app/gateways/TestRoomStreamGateway";
import { TestTurnstileGateway } from "~/modules/rooms/client/app/gateways/TestTurnstileGateway";
import { TestVideoPlayerGateway } from "~/modules/rooms/client/app/gateways/TestVideoPlayerGateway";
import { TestRoomRepository } from "~/modules/rooms/client/app/repositories/TestRoomRepository";
import { TestCatalogueRepository } from "~/modules/videos/client/app/repositories/TestCatalogueRepository";

export function bootstrapDevContainer() {
  container.register("IAnalyticsGateway", new BrowserAnalyticsGateway());
  container.register("IPrefsGateway", new CookiePrefsGateway());
  container.register("IShareGateway", new BrowserShareGateway());
  container.register("ICatalogueRepository", new TestCatalogueRepository());
  container.register("IRoomRepository", new TestRoomRepository());
  container.register("IRoomStreamGateway", new TestRoomStreamGateway());
  container.register("ITurnstileGateway", new TestTurnstileGateway());
  container.register("IPlayerGateway", new StoragePlayerGateway());
  container.register(
    "IVideoPlayerGateway",
    new TestVideoPlayerGateway(import.meta.env.MODE !== "mock"),
  );
  container.register("IGameSoundGateway", new BrowserGameSoundGateway());
}
