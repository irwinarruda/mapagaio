import { findDemoRoom } from "~/client/mock/db";
import type {
  IRoomStreamGateway,
  RoomStreamHandlers,
} from "./IRoomStreamGateway";

export class TestRoomStreamGateway implements IRoomStreamGateway {
  open(code: string, handlers: RoomStreamHandlers) {
    return findDemoRoom(code).listen(handlers);
  }
}
