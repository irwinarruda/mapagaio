import { Play } from "lucide-react";
import { useRef } from "react";
import { ErrorNote } from "~/client/shared/components/ErrorNote";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { hasUnreadMessage } from "~/modules/rooms/client/app/services/RoomService";
import { hasTooFewVideos } from "~/modules/rooms/client/app/utils/locations";
import { findHost, isHost } from "~/modules/rooms/client/app/utils/players";
import { ChatIcon } from "~/modules/rooms/client/components/ChatIcon";
import { ChatPanel } from "~/modules/rooms/client/components/ChatPanel";
import { RoomHeader } from "~/modules/rooms/client/components/RoomHeader";
import { InvitePanel } from "./InvitePanel";
import { OptionsPanel } from "./OptionsPanel";
import { OptionsSummary } from "./OptionsSummary";
import { PlayerList } from "./PlayerList";

export function LobbyScreen() {
  const { lobby: t, chat, errors } = useDictionary();
  const room = useApp((state) => state.room);
  const catalogue = useApp((state) => state.catalogue);
  const roomError = useApp((state) => state.roomError);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const startMatch = useApp((state) => state.startMatch);
  const readMessageId = useApp((state) => state.readMessageId);
  const chatBox = useRef<HTMLDivElement>(null);
  if (!room) return undefined;

  const { isSolo, options, players } = room;
  const hasChat = !isSolo && room.settings.hasChat;
  const amHost = isHost(room);
  const host = findHost(room);
  const isUnread = hasUnreadMessage(room, readMessageId);
  const isShort = hasTooFewVideos(catalogue, options);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <RoomHeader isSolo={room.isSolo} />

      <main
        className={cn(
          "mx-auto grid w-full flex-1 content-start gap-4 px-4 py-3 lg:min-h-0 lg:px-8 lg:pb-8",
          isSolo ? "max-w-xl lg:content-center" : "lg:content-stretch",
          !isSolo &&
            (hasChat
              ? "max-w-7xl lg:grid-cols-[19rem_minmax(0,1fr)_22rem]"
              : "max-w-5xl lg:grid-cols-[19rem_minmax(0,1fr)]"),
        )}
      >
        {!isSolo && (
          <div className="flex min-h-0 flex-col gap-4">
            <InvitePanel code={room.code} />
            <PlayerList room={room} />
          </div>
        )}

        <section
          className={cn(
            "flex min-h-0 flex-col rounded-2xl border border-line bg-surface",
            !amHost && "max-lg:order-last",
          )}
        >
          {amHost ? (
            <OptionsPanel catalogue={catalogue} room={room} />
          ) : (
            <OptionsSummary hostName={host?.name ?? ""} room={room} />
          )}
          <div
            className={cn(
              "flex flex-col gap-2 rounded-b-2xl border-line border-t bg-surface p-4",
              amHost && "lobby-start",
            )}
          >
            <ErrorNote code={roomError} messages={errors} />
            {amHost ? (
              <div className="flex gap-2">
                {hasChat && (
                  <Button
                    aria-label={
                      isUnread ? `${chat.title}: ${chat.unread}` : chat.title
                    }
                    className="size-14! rounded-xl lg:hidden"
                    onClick={() =>
                      chatBox.current?.scrollIntoView({ block: "center" })
                    }
                    size="icon"
                    variant="secondary"
                  >
                    <ChatIcon isUnread={isUnread} />
                  </Button>
                )}
                <Button
                  className="h-14! flex-1 rounded-xl font-display text-lg"
                  disabled={isRoomBusy || isShort}
                  onClick={() => void startMatch()}
                >
                  <Play className="size-5! fill-current" />
                  {isSolo ? t.startSolo : t.start}
                </Button>
              </div>
            ) : (
              <p className="py-3 text-center text-fg-muted" role="status">
                {formatText(t.waitHost, { name: host?.name ?? "" })}
              </p>
            )}
            {amHost && !isSolo && players.length === 1 && (
              <p className="text-center text-fg-muted text-sm max-lg:hidden">
                {t.alone}
              </p>
            )}
          </div>
        </section>

        {hasChat && (
          <div
            className="flex h-96 min-h-0 flex-col rounded-2xl border border-line bg-surface lg:h-auto"
            ref={chatBox}
          >
            <ChatPanel />
          </div>
        )}
      </main>
    </div>
  );
}
