import { createFileRoute } from "@tanstack/react-router";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import { ensureSession } from "~/server/shared/http/utils/session";
import { verifyTurnstile } from "~/server/shared/http/utils/turnstile";
import { TurnstileAction } from "~/shared/contracts/http/turnstile";

export const Route = createFileRoute("/api/v1/rooms")({
  server: {
    handlers: {
      GET: handle(RoomEndpoints.list, async () =>
        getServer().services.rooms.listRooms(),
      ),
      POST: handle(RoomEndpoints.create, async ({ request, headers, body }) => {
        const { services, turnstile } = getServer();
        await verifyTurnstile(
          turnstile,
          body.turnstileToken,
          TurnstileAction.CreateRoom,
          request,
        );
        return {
          code: services.rooms.createRoom(
            ensureSession(request, headers),
            body.profile,
            body.isSolo,
          ),
        };
      }),
    },
  },
});
