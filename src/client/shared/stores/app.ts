import { create } from "zustand";
import { composeServices } from "~/client/libs/zustand/composeServices";
import {
  type AnalyticsService,
  createAnalyticsService,
} from "~/client/shared/app/services/AnalyticsService";
import {
  createPrefsService,
  type PrefsService,
} from "~/client/shared/app/services/PrefsService";
import {
  createShareService,
  type ShareService,
} from "~/client/shared/app/services/ShareService";
import {
  createGameSoundService,
  type GameSoundService,
} from "~/modules/rooms/client/app/services/GameSoundService";
import {
  createPlayerService,
  type PlayerService,
} from "~/modules/rooms/client/app/services/PlayerService";
import {
  createRoomService,
  type RoomService,
} from "~/modules/rooms/client/app/services/RoomService";
import {
  createVideoService,
  type VideoService,
} from "~/modules/rooms/client/app/services/VideoService";
import {
  type CatalogueService,
  createCatalogueService,
} from "~/modules/videos/client/app/services/CatalogueService";

export type AppServices = AnalyticsService &
  PrefsService &
  ShareService &
  CatalogueService &
  PlayerService &
  RoomService &
  VideoService &
  GameSoundService;

type OwnFields<Service> = Partial<Service> & {
  [Field in Exclude<keyof AppServices, keyof Service>]?: never;
};
export type SetOwn<Service> = (
  change: OwnFields<Service> | ((state: AppServices) => OwnFields<Service>),
) => void;
export type ServiceCreator<Service> = (
  set: SetOwn<Service>,
  get: () => AppServices,
) => Service;

export const useApp = create<AppServices>()((set, get) =>
  composeServices(
    createAnalyticsService(set, get),
    createPrefsService(set, get),
    createShareService(set, get),
    createCatalogueService(set, get),
    createPlayerService(set, get),
    createRoomService(set, get),
    createVideoService(set, get),
    createGameSoundService(set, get),
  ),
);
