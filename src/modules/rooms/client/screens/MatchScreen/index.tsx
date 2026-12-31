import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ErrorNote } from "~/client/shared/components/ErrorNote";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { readShortcut } from "~/client/shared/utils/shortcut";
import { VideoStage } from "~/modules/rooms/client/components/VideoStage";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import { GuessActions } from "./GuessActions";
import { MatchHud } from "./MatchHud";
import { MatchMap } from "./MatchMap";
import { RevealPanel } from "./RevealPanel";

const ErrorMs = 6_000;

export function MatchScreen() {
  const { match: t, errors } = useDictionary();
  const navigate = useNavigate();
  const room = useApp((state) => state.room);
  const roomError = useApp((state) => state.roomError);
  const leaveRoom = useApp((state) => state.leaveRoom);
  const dismissRoomError = useApp((state) => state.dismissRoomError);
  const closeMap = useApp((state) => state.closeMap);
  const toggleMap = useApp((state) => state.toggleMap);
  const isReveal = room?.phase === RoomPhase.Reveal;
  const title =
    room &&
    formatText(t.round, { number: room.roundNumber, count: room.roundCount });

  useEffect(() => {
    if (!roomError) return;
    const timer = setTimeout(dismissRoomError, ErrorMs);
    return () => clearTimeout(timer);
  }, [roomError, dismissRoomError]);

  useEffect(() => {
    function pressKey(event: KeyboardEvent) {
      if (event.repeat) return;
      const key = readShortcut(event);
      if (key === "Escape") closeMap();
      if (key === "m") toggleMap();
    }
    window.addEventListener("keydown", pressKey);
    return () => window.removeEventListener("keydown", pressKey);
  }, [closeMap, toggleMap]);

  if (!room || !title) return undefined;

  return (
    <main className="group/match fixed inset-0 overflow-hidden bg-page">
      <h1 className="sr-only">{title}</h1>
      <VideoStage title={title} />
      <MatchMap room={room} />
      <MatchHud
        onLeave={() => void leaveRoom().then(() => navigate({ to: "/" }))}
        room={room}
        title={title}
      />
      {room.phase === RoomPhase.Guessing && <GuessActions room={room} />}
      {isReveal && <RevealPanel key={room.roundNumber} room={room} />}
      <div className="fixed top-20 left-1/2 z-40 w-max max-w-[90vw] -translate-x-1/2">
        <ErrorNote code={roomError} messages={errors} />
      </div>
    </main>
  );
}
