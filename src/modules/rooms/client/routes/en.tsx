import { createFileRoute } from "@tanstack/react-router";
import { describeHome } from "~/client/shared/utils/siteHead";
import { HomeScreen } from "~/modules/rooms/client/screens/HomeScreen";
import { Locale } from "~/shared/domain/prefs";

export const Route = createFileRoute("/en")({
  head({ match }) {
    return describeHome(Locale.English, match);
  },
  component: HomeScreen,
});
