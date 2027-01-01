import { createFileRoute } from "@tanstack/react-router";
import { describeHome } from "~/client/shared/utils/siteHead";
import { HomeScreen } from "~/modules/rooms/client/screens/HomeScreen";

export const Route = createFileRoute("/en")({
  head: describeHome,
  component: HomeScreen,
});
