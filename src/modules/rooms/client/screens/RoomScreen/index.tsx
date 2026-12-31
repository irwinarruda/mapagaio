import { Link, lazyRouteComponent } from "@tanstack/react-router";
import { Suspense, useEffect } from "react";
import { Mark } from "~/client/shared/components/Logo";
import { PageMessage } from "~/client/shared/components/PageMessage";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { Seat } from "~/modules/rooms/client/app/entities/Seat";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import { JoinForm } from "./JoinForm";
import { useTabTitle } from "./useTabTitle";

const ScreensPastTheDoor = {
  lobby: lazyRouteComponent(
    () => import("~/modules/rooms/client/screens/LobbyScreen"),
    "LobbyScreen",
  ),
  match: lazyRouteComponent(
    () => import("~/modules/rooms/client/screens/MatchScreen"),
    "MatchScreen",
  ),
  final: lazyRouteComponent(
    () => import("~/modules/rooms/client/screens/FinalScreen"),
    "FinalScreen",
  ),
};

export function RoomScreen({ code }: { code: string }) {
  const { join, match } = useDictionary();
  const seat = useApp((state) => state.seat);
  const room = useApp((state) => state.room);
  const isConnectionLost = useApp((state) => state.isConnectionLost);
  useTabTitle(room);
  const enterRoom = useApp((state) => state.enterRoom);
  const closeRoom = useApp((state) => state.closeRoom);
  const loadPlayer = useApp((state) => state.loadPlayer);
  const loadCatalogue = useApp((state) => state.loadCatalogue);
  const loadGameSounds = useApp((state) => state.loadGameSounds);

  useEffect(() => {
    for (const screen of Object.values(ScreensPastTheDoor)) {
      if (screen.preload) void screen.preload();
    }
    void loadGameSounds();
  }, [loadGameSounds]);

  useEffect(() => {
    loadPlayer();
    void loadCatalogue();
    void enterRoom(code);
    return closeRoom;
  }, [closeRoom, code, enterRoom, loadCatalogue, loadPlayer]);

  if (seat === Seat.Missing) {
    return (
      <PageMessage body={join.missingBody} title={join.missingTitle}>
        <Button nativeButton={false} render={<Link to="/" />}>
          {join.missingAction}
        </Button>
      </PageMessage>
    );
  }
  if (seat === Seat.Outside) return <JoinForm code={code} />;
  if (!room) return <Loading />;

  return (
    <>
      <Suspense fallback={<Loading />}>
        <RoomView phase={room.phase} />
      </Suspense>
      {isConnectionLost && (
        <p
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-warning-line bg-warning-soft px-3 py-1.5 text-sm text-warning shadow-md"
          role="status"
        >
          {match.reconnecting}
        </p>
      )}
    </>
  );
}

function RoomView({ phase }: { phase: RoomPhase }) {
  const { lobby: Lobby, match: Match, final: Final } = ScreensPastTheDoor;
  if (phase === RoomPhase.Lobby) return <Lobby />;
  if (phase === RoomPhase.Finished) return <Final />;

  return <Match />;
}

function Loading() {
  const { common } = useDictionary();

  return (
    <main className="grid min-h-dvh place-items-center" role="status">
      <Mark isLoading label={common.loading} />
    </main>
  );
}
