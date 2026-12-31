import { createFileRoute, redirect } from "@tanstack/react-router";
import { RoomScreen } from "~/modules/rooms/client/screens/RoomScreen";
import {
  normalizeRoomCode,
  RoomCodePattern,
} from "~/modules/rooms/domain/room-code";

export const Route = createFileRoute("/r/$code")({
  beforeLoad({ params }) {
    const code = normalizeRoomCode(params.code);
    if (code !== params.code && RoomCodePattern.test(code)) {
      throw redirect({ to: "/r/$code", params: { code } });
    }
  },
  head() {
    return { meta: [{ name: "robots", content: "noindex" }] };
  },
  component: RoomRoute,
});

function RoomRoute() {
  const { code } = Route.useParams();

  return <RoomScreen code={code} key={code} />;
}
