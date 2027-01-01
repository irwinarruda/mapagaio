import { ArrowRight, Lock } from "lucide-react";
import { useEffect } from "react";
import { Spinner } from "~/client/shared/components/Spinner";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { RoomTask } from "~/modules/rooms/client/app/entities/RoomTask";
import { Avatar } from "~/modules/rooms/client/components/Avatar";

export function PublicRooms({ onEnter }: { onEnter: (code: string) => void }) {
  const { home: t } = useDictionary();
  const rooms = useApp((state) => state.publicRooms);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const task = useApp((state) => state.runningTask);
  const enteringCode =
    task?.kind === RoomTask.JoinListed ? task.target : undefined;
  const watchPublicRooms = useApp((state) => state.watchPublicRooms);

  useEffect(watchPublicRooms, [watchPublicRooms]);

  if (rooms.length === 0) return undefined;

  return (
    <section className="flex flex-col gap-2 border-line border-t pt-5">
      <h2 className="font-normal font-sans text-fg-muted text-sm">
        {t.publicRooms}
      </h2>
      <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
        {rooms.map((room) => (
          <li
            className="flex shrink-0 items-center gap-3 rounded-xl border border-line bg-surface p-2.5 pl-3.5"
            key={room.code}
          >
            <Avatar className="text-2xl" emoji={room.hostEmoji} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="truncate">
                  {formatText(t.roomOf, { name: room.hostName })}
                </span>
                {room.hasPassword && (
                  <Lock
                    aria-label={t.withPassword}
                    className="size-3.5 shrink-0 text-fg-muted"
                  />
                )}
              </span>
              <span className="text-fg-muted text-sm">
                {formatText(room.isPlaying ? t.roomPlaying : t.roomWaiting, {
                  count: room.playerCount,
                  max: room.maxPlayers,
                })}
              </span>
            </div>
            <Button
              aria-busy={room.code === enteringCode}
              aria-label={`${t.join}: ${formatText(t.roomOf, { name: room.hostName })}`}
              className="h-11! rounded-xl px-3.5"
              disabled={isRoomBusy}
              onClick={() => onEnter(room.code)}
              variant="secondary"
            >
              {t.join}
              {room.code === enteringCode ? <Spinner /> : <ArrowRight />}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
