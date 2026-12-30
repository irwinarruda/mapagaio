import { Crown } from "lucide-react";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { formatText } from "~/client/shared/utils/formatText";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";

export function PlayerList({ room }: { room: RoomDTO }) {
  const { lobby: t } = useDictionary();
  const online = room.players.filter(({ isOnline }) => isOnline).length;

  return (
    <section className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface p-4 lg:flex-1">
      <div className="flex items-baseline justify-between">
        <h2 className="text-title-sm">{t.players}</h2>
        <span className="flex items-center gap-1.5 text-fg-muted text-sm">
          <span className="size-2 rounded-full bg-success" />
          {formatText(t.online, { count: online })}
        </span>
      </div>
      <ul className="-mx-2 mt-2 flex min-h-0 flex-col overflow-y-auto">
        {room.players.map((player) => (
          <li
            className={cn(
              "flex min-h-12 items-center gap-3 rounded-lg px-2",
              !player.isOnline && "opacity-55",
            )}
            key={player.id}
          >
            <span className="relative text-2xl">
              <Avatar emoji={player.emoji} />
              <span
                className={cn(
                  "absolute -right-0.5 bottom-0.5 size-2.5 rounded-full ring-2 ring-surface",
                  player.isOnline ? "bg-success" : "bg-fg-faint",
                )}
              />
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
              {player.name}
              {player.id === room.meId && (
                <span className="font-normal text-fg-muted"> ({t.you})</span>
              )}
            </span>
            {!player.isOnline && (
              <span className="text-fg-muted text-xs">{t.away}</span>
            )}
            {player.id === room.hostId && (
              <span className="flex items-center gap-1 text-warning text-xs">
                <Crown aria-hidden="true" className="size-3.5" />
                {t.host}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
