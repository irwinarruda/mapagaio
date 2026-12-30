import { createFileRoute } from "@tanstack/react-router";
import { roomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import { readSession } from "~/server/shared/http/utils/session";

export const Route = createFileRoute("/api/v1/rooms/$code")({
  server: {
    handlers: {
      GET: handle(roomEndpoints.preview, async ({ request, params }) =>
        getServer().services.rooms.previewRoom(
          params.code,
          readSession(request),
        ),
      ),
    },
  },
});
