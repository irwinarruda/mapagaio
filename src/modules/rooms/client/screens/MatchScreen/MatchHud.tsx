import { Check, Flag, LogOut } from "lucide-react";
import { AppIcon } from "~/client/shared/components/Logo";
import { Button } from "~/client/shared/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/client/shared/components/ui/dialog";
import { cn } from "~/client/shared/components/ui/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/client/shared/components/ui/popover";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { hasUnreadMessage } from "~/modules/rooms/client/app/services/RoomService";
import { isHost } from "~/modules/rooms/client/app/utils/players";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import { ChatIcon } from "~/modules/rooms/client/components/ChatIcon";
import { ChatPanel } from "~/modules/rooms/client/components/ChatPanel";
import { RoundClock } from "~/modules/rooms/client/components/RoundClock";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";
import { SoundControl } from "./SoundControl";
import { VideoControls } from "./VideoControls";

const ShownPlayers = 5;
const HudButton = "size-11! bg-surface/95 text-fg shadow-md hover:bg-surface";

export function MatchHud({
  room,
  title,
  onLeave,
}: {
  room: RoomDTO;
  title: string;
  onLeave: () => void;
}) {
  const { match: t } = useDictionary();
  const advance = useApp((state) => state.advance);
  const isMapOpen = useApp((state) => state.isMapOpen);
  const isGuessing = room.phase === RoomPhase.Guessing;
  const canEndRound =
    isGuessing &&
    !room.isSolo &&
    room.phaseEndsAt === undefined &&
    isHost(room);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 *:*:pointer-events-auto">
        <div className="flex flex-col items-start gap-2">
          <p className="flex h-11 items-center gap-2 whitespace-nowrap rounded-lg bg-surface/95 px-2.5 sm:px-3 font-medium text-sm shadow-md">
            <AppIcon className="hidden h-6 sm:block" />
            <span className="hidden sm:inline">{title}</span>
            <span aria-hidden="true" className="font-mono sm:hidden">
              {room.roundNumber}/{room.roundCount}
            </span>
          </p>
          {!room.isSolo && isGuessing && !isMapOpen && (
            <>
              <Guessers room={room} />
              {canEndRound && (
                <Button
                  className="h-11! bg-surface/95 px-3 text-fg shadow-md hover:bg-surface"
                  onClick={() => void advance()}
                  variant="ghost"
                >
                  <Flag />
                  {t.endRound}
                </Button>
              )}
            </>
          )}
        </div>
        {isGuessing ? <RoundClock endsAt={room.phaseEndsAt} /> : <span />}
        <div className="flex flex-col items-end gap-2 md:flex-row-reverse md:items-start md:gap-1.5">
          <div className="flex gap-1.5">
            {room.phase !== RoomPhase.Reveal && (
              <SoundControl className={HudButton} />
            )}
            {!room.isSolo && room.settings.hasChat && (
              <ChatButton room={room} />
            )}
            <LeaveButton onLeave={onLeave} />
          </div>
          {isGuessing && !isMapOpen && (
            <VideoControls controls={room.options.controls} />
          )}
        </div>
      </div>
    </div>
  );
}

function Guessers({ room }: { room: RoomDTO }) {
  const { match: t } = useDictionary();
  const online = room.players.filter(({ isOnline }) => isOnline);
  const guessed = online.filter(({ hasGuessed }) => hasGuessed);

  return (
    <ul
      aria-label={formatText(t.guessed, {
        count: guessed.length,
        total: online.length,
      })}
      className="flex w-fit items-center gap-1 rounded-lg bg-surface/95 p-1 shadow-md"
    >
      {online.slice(0, ShownPlayers).map((player) => (
        <li
          className={cn(
            "relative grid size-9 place-items-center rounded-md text-xl transition-opacity",
            player.hasGuessed ? "bg-success-soft" : "opacity-60",
          )}
          key={player.id}
          title={player.name}
        >
          <Avatar emoji={player.emoji} />
          {player.hasGuessed && (
            <Check
              className="absolute -right-0.5 -bottom-0.5 size-4 rounded-full bg-success-solid p-0.5 text-on-success"
              strokeWidth={4}
            />
          )}
        </li>
      ))}
      {online.length > ShownPlayers && (
        <li className="px-1.5 font-mono text-fg-muted text-xs">
          {guessed.length}/{online.length}
        </li>
      )}
    </ul>
  );
}

function ChatButton({ room }: { room: RoomDTO }) {
  const { chat: t } = useDictionary();
  const readMessageId = useApp((state) => state.readMessageId);
  const isChatOpen = useApp((state) => state.isChatOpen);
  const setChatOpen = useApp((state) => state.setChatOpen);
  const isUnread = !isChatOpen && hasUnreadMessage(room, readMessageId);

  return (
    <Popover onOpenChange={(open) => setChatOpen(open)} open={isChatOpen}>
      <PopoverTrigger
        render={
          <Button
            aria-label={isUnread ? `${t.title}: ${t.unread}` : t.title}
            className={cn(
              HudButton,
              "aria-expanded:bg-primary-soft aria-expanded:text-primary-fg",
            )}
            size="icon"
            variant="ghost"
          >
            <ChatIcon isUnread={isUnread} />
          </Button>
        }
      />
      <PopoverContent
        align="end"
        className="h-96 max-h-[70dvh] w-[calc(100vw-1.5rem)] gap-0 p-0 sm:w-88"
      >
        <ChatPanel onClose={() => setChatOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

function LeaveButton({ onLeave }: { onLeave: () => void }) {
  const { match: t } = useDictionary();

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            aria-label={t.leave}
            className={HudButton}
            size="icon"
            variant="ghost"
          >
            <LogOut />
          </Button>
        }
      />
      <DialogContent className="sm:max-w-sm" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t.leaveTitle}</DialogTitle>
          <DialogDescription>{t.leaveBody}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onLeave} variant="destructive">
            {t.leave}
          </Button>
          <DialogClose render={<Button />}>{t.stay}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
