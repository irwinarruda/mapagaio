import type { IAnalyticsGateway } from "~/client/shared/app/gateways/IAnalyticsGateway";
import type { IPrefsGateway } from "~/client/shared/app/gateways/IPrefsGateway";
import type { IShareGateway } from "~/client/shared/app/gateways/IShareGateway";
import type { IGameSoundGateway } from "~/modules/rooms/client/app/gateways/IGameSoundGateway";
import type { IPlayerGateway } from "~/modules/rooms/client/app/gateways/IPlayerGateway";
import type { IRoomStreamGateway } from "~/modules/rooms/client/app/gateways/IRoomStreamGateway";
import type { ITurnstileGateway } from "~/modules/rooms/client/app/gateways/ITurnstileGateway";
import type { IVideoPlayerGateway } from "~/modules/rooms/client/app/gateways/IVideoPlayerGateway";
import type { IRoomRepository } from "~/modules/rooms/client/app/repositories/IRoomRepository";
import type { ICatalogueRepository } from "~/modules/videos/client/app/repositories/ICatalogueRepository";

export type InjectableItems = {
  IAnalyticsGateway: IAnalyticsGateway;
  IPrefsGateway: IPrefsGateway;
  IShareGateway: IShareGateway;
  ICatalogueRepository: ICatalogueRepository;
  IRoomRepository: IRoomRepository;
  IRoomStreamGateway: IRoomStreamGateway;
  ITurnstileGateway: ITurnstileGateway;
  IPlayerGateway: IPlayerGateway;
  IVideoPlayerGateway: IVideoPlayerGateway;
  IGameSoundGateway: IGameSoundGateway;
};

export function createContainer() {
  const items = new Map<keyof InjectableItems, unknown>();
  return {
    register<K extends keyof InjectableItems>(
      key: K,
      value: InjectableItems[K],
    ) {
      items.set(key, value);
    },
    get<K extends keyof InjectableItems>(key: K) {
      const item = items.get(key);
      if (item === undefined) {
        throw new Error(`No registration found for "${String(key)}".`);
      }
      return item as InjectableItems[K];
    },
  };
}
