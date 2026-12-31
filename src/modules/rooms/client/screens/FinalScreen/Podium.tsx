import { Crown } from "lucide-react";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useFormats } from "~/client/shared/hooks/useFormats";
import type { RankedPlayer } from "~/modules/rooms/client/app/utils/ranking";
import { MapPin } from "~/modules/rooms/client/components/MapPin";

const Sides = ["order-2", "order-1", "order-3"];
const Steps = [
  {
    block: "h-46 bg-primary text-on-primary sm:h-52",
    pin: "h-26 scale-200",
    delay: "[--delay:0.7s]",
  },
  {
    block: "h-36 bg-primary-soft text-primary-fg sm:h-40",
    pin: "h-20 scale-150",
    delay: "[--delay:0.35s]",
  },
  {
    block: "h-28 bg-raised text-fg sm:h-30",
    pin: "h-20 scale-150",
    delay: "[--delay:0s]",
  },
];

export function Podium({
  players,
  meId,
}: {
  players: readonly RankedPlayer[];
  meId: string;
}) {
  const { lobby } = useDictionary();
  const format = useFormats();

  return (
    <ol className="flex w-full items-end justify-center gap-1.5 border-line border-b sm:gap-3">
      {players.map((player, index) => {
        const step = Steps[player.position - 1] ?? Steps[2];
        const isMe = player.id === meId;
        return (
          <li
            className={cn(
              "flex min-w-0 max-w-48 flex-1 flex-col items-center",
              players.length > 1 && Sides[index],
              step?.delay,
            )}
            key={player.id}
          >
            {player.position === 1 && (
              <Crown
                aria-hidden="true"
                className="podium-crown size-10 fill-warning-solid text-warning"
                strokeWidth={1.5}
              />
            )}
            <div className="podium-pin">
              <div className={cn("flex origin-bottom items-end", step?.pin)}>
                <MapPin
                  color={player.color}
                  emoji={player.emoji}
                  isMine={isMe}
                />
              </div>
            </div>
            <div
              className={cn(
                "podium-block flex w-full flex-col items-center rounded-t-xl px-1.5 pt-3 text-center sm:px-3",
                step?.block,
              )}
            >
              <span className="font-display font-semibold text-4xl leading-none">
                {player.position}
              </span>
              <span
                className="wrap-anywhere mt-2 line-clamp-2 font-medium text-sm leading-tight sm:text-base"
                title={player.name}
              >
                {player.name}
                {isMe && <span className="sr-only"> ({lobby.you})</span>}
              </span>
              <span className="mt-1 font-semibold text-sm tabular-nums sm:text-base">
                {format.points(player.total)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
