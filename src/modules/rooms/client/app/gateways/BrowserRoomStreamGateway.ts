import { toPath } from "~/client/shared/app/gateways/ApiClient";
import { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import type {
  IRoomStreamGateway,
  RoomStreamHandlers,
} from "./IRoomStreamGateway";

const SleepMs = 20_000;

export class BrowserRoomStreamGateway implements IRoomStreamGateway {
  open(code: string, handlers: RoomStreamHandlers) {
    const source = new EventSource(toPath(RoomEndpoints.events.path, { code }));
    source.onmessage = ({ data }: MessageEvent<string>) => {
      const room = RoomDTO.safeParse(JSON.parse(data));
      if (room.success) handlers.onRoom(room.data);
    };
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) handlers.onRefused();
      else handlers.onInterrupted();
    };
    const stopWatching = watchSleep(handlers.onWake);
    return () => {
      stopWatching();
      source.close();
    };
  }
}

function watchSleep(onWake: () => void) {
  let hiddenSince: number | undefined;
  function look() {
    if (document.hidden) {
      hiddenSince ??= Date.now();
      return;
    }
    const sleptMs = hiddenSince === undefined ? 0 : Date.now() - hiddenSince;
    hiddenSince = undefined;
    if (sleptMs > SleepMs) onWake();
  }
  document.addEventListener("visibilitychange", look);
  window.addEventListener("online", onWake);
  return () => {
    document.removeEventListener("visibilitychange", look);
    window.removeEventListener("online", onWake);
  };
}
