import { createFileRoute } from "@tanstack/react-router";
import { roomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import { requireSession } from "~/server/shared/http/utils/session";

export const Route = createFileRoute("/api/v1/rooms/$code/match")({
  server: {
    handlers: {
      POST: handle(roomEndpoints.start, async ({ request, params }) => {
        getServer().services.rooms.startMatch(
          params.code,
          requireSession(request),
        );
      }),
    },
  },
});
