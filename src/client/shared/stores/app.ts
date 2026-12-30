import { create, type StateCreator } from "zustand";
import { composeServices } from "~/client/libs/zustand/composeServices";
import {
  createPrefsService,
  type PrefsService,
} from "~/client/shared/app/services/PrefsService";
import {
  createShareService,
  type ShareService,
} from "~/client/shared/app/services/ShareService";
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

export type AppServices = PrefsService &
  ShareService &
  CatalogueService &
  PlayerService &
  RoomService &
  VideoService;

export type ServiceCreator<T> = StateCreator<AppServices, [], [], T>;

export const useApp = create<AppServices>()((...args) =>
  composeServices(
    createPrefsService(...args),
    createShareService(...args),
    createCatalogueService(...args),
    createPlayerService(...args),
    createRoomService(...args),
    createVideoService(...args),
  ),
);
