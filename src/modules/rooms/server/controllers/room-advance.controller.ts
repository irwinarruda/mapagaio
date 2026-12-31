import { createFileRoute } from "@tanstack/react-router";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import { requireSession } from "~/server/shared/http/utils/session";

export const Route = createFileRoute("/api/v1/rooms/$code/match/advance")({
  server: {
    handlers: {
      POST: handle(RoomEndpoints.advance, async ({ request, params, body }) => {
        getServer().services.rooms.advance(
          params.code,
          requireSession(request),
          body.phase,
        );
      }),
    },
  },
});
