import { createFileRoute } from "@tanstack/react-router";
import { roomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import { ensureSession } from "~/server/shared/http/utils/session";

export const Route = createFileRoute("/api/v1/rooms")({
  server: {
    handlers: {
      GET: handle(roomEndpoints.list, async () =>
        getServer().services.rooms.listRooms(),
      ),
      POST: handle(
        roomEndpoints.create,
        async ({ request, headers, body }) => ({
          code: getServer().services.rooms.createRoom(
            ensureSession(request, headers),
            body.profile,
            body.isSolo,
          ),
        }),
      ),
    },
  },
});
