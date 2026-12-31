import { createFileRoute } from "@tanstack/react-router";
import { RoomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";
import {
  ensureSession,
  readSession,
  requireSession,
} from "~/server/shared/http/utils/session";
import { verifyTurnstile } from "~/server/shared/http/utils/turnstile";
import { TurnstileAction } from "~/shared/contracts/http/turnstile";

export const Route = createFileRoute("/api/v1/rooms/$code/me")({
  server: {
    handlers: {
      PUT: handle(
        RoomEndpoints.join,
        async ({ request, headers, params, body }) => {
          const { services, turnstile } = getServer();
          const existingSession = readSession(request);
          const isReturning =
            existingSession !== undefined &&
            services.rooms.hasJoined(params.code, existingSession);
          if (!isReturning) {
            await verifyTurnstile(
              turnstile,
              body.turnstileToken,
              TurnstileAction.JoinRoom,
              request,
            );
          }
          services.rooms.joinRoom(
            params.code,
            ensureSession(request, headers),
            body,
          );
        },
      ),
      DELETE: handle(RoomEndpoints.leave, async ({ request, params }) => {
        getServer().services.rooms.leaveRoom(
          params.code,
          requireSession(request),
        );
      }),
    },
  },
});
