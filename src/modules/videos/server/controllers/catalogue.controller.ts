import { createFileRoute } from "@tanstack/react-router";
import { catalogueEndpoints } from "~/modules/videos/contracts/http/catalogue-endpoints";
import { getServer } from "~/server/production";
import { handle } from "~/server/shared/http/utils/handle";

export const Route = createFileRoute("/api/v1/catalogue")({
  server: {
    handlers: {
      GET: handle(catalogueEndpoints.get, async () => ({
        groups: getServer().services.videos.summarize(),
      })),
    },
  },
});
