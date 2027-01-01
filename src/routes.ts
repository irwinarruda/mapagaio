import { index, rootRoute, route } from "@tanstack/virtual-file-routes";

export const routes = rootRoute("client/routes/__root.tsx", [
  index("modules/rooms/client/routes/index.tsx"),
  route("/en", "modules/rooms/client/routes/en.tsx"),
  route("/terms", "client/routes/terms.tsx"),
  route("/privacy", "client/routes/privacy.tsx"),
  route("/r/$code", "modules/rooms/client/routes/r/$code.tsx"),
  route(
    "/api/v1/catalogue",
    "modules/videos/server/controllers/catalogue.controller.ts",
  ),
  route(
    "/api/v1/rooms",
    "modules/rooms/server/controllers/rooms.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code",
    "modules/rooms/server/controllers/room.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/events",
    "modules/rooms/server/controllers/room-events.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/me",
    "modules/rooms/server/controllers/room-me.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/me/seat",
    "modules/rooms/server/controllers/room-seat.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/options",
    "modules/rooms/server/controllers/room-options.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/settings",
    "modules/rooms/server/controllers/room-settings.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/messages",
    "modules/rooms/server/controllers/room-messages.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/match",
    "modules/rooms/server/controllers/room-match.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/match/advance",
    "modules/rooms/server/controllers/room-advance.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/guess",
    "modules/rooms/server/controllers/room-guess.controller.ts",
  ),
  route(
    "/api/v1/rooms/$code/video-report",
    "modules/rooms/server/controllers/room-video-report.controller.ts",
  ),
]);
