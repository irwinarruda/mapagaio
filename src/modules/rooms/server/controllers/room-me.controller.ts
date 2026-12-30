import { createFileRoute } from "@tanstack/react-router";
import { roomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import {
  ensureSession,
  requireSession,
} from "~/server/shared/http/utils/session";

export const Route = createFileRoute("/api/v1/rooms/$code/me")({
  server: {
    handlers: {
      PUT: handle(
        roomEndpoints.join,
        async ({ request, headers, params, body }) => {
          getServer().services.rooms.joinRoom(
            params.code,
            ensureSession(request, headers),
            body,
          );
        },
      ),
      DELETE: handle(roomEndpoints.leave, async ({ request, params }) => {
        getServer().services.rooms.leaveRoom(
          params.code,
          requireSession(request),
        );
      }),
    },
  },
});
