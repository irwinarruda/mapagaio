import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { findMe } from "~/modules/rooms/client/app/utils/players";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";

export function PlayingAs({ room }: { room: RoomDTO }) {
  const { lobby: t } = useDictionary();
  const me = findMe(room);
  if (!me) return undefined;

  return (
    <p className="flex min-w-0 items-center gap-2">
      <span className="sr-only">{t.playingAs}</span>
      <Avatar className="text-xl" emoji={me.emoji} />
      <span className="truncate font-medium">{me.name}</span>
    </p>
  );
}
