import { createFileRoute } from "@tanstack/react-router";
import { roomEndpoints } from "~/modules/rooms/contracts/http/room-endpoints";
import { getServer } from "~/server/production";
import { TooManyRequestsException } from "~/server/shared/errors/application-errors";
import { readClientAddress } from "~/server/shared/http/utils/client-address";
import { createEventStream } from "~/server/shared/http/utils/event-stream";
import { handle } from "~/server/shared/http/utils/handle";
import { maxStreamsPerAddress } from "~/server/shared/http/utils/request-limits";
import { requireSession } from "~/server/shared/http/utils/session";

export const Route = createFileRoute("/api/v1/rooms/$code/events")({
  server: {
    handlers: {
      GET: handle(roomEndpoints.events, async ({ request, params }) => {
        const session = requireSession(request);
        const { limiter, services } = getServer();
        const release = limiter.hold(
          "streams",
          readClientAddress(request),
          maxStreamsPerAddress,
        );
        if (!release) throw new TooManyRequestsException();
        try {
          return createEventStream(request, (send, close) => {
            const unsubscribe = services.rooms.subscribe(
              params.code,
              session,
              send,
              close,
            );
            return () => {
              unsubscribe();
              release();
            };
          });
        } catch (error) {
          release();
          throw error;
        }
      }),
    },
  },
});
