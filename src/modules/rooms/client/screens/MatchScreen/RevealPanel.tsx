import { ArrowRight, ExternalLink, Zap } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useFormats } from "~/client/shared/hooks/useFormats";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { describeDistance } from "~/modules/rooms/client/app/utils/distance";
import { isHost } from "~/modules/rooms/client/app/utils/players";
import { rankResults } from "~/modules/rooms/client/app/utils/ranking";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import { Meter } from "~/modules/rooms/client/components/Meter";
import { PlaceName } from "~/modules/rooms/client/components/PlaceName";
import { useSecondsLeft } from "~/modules/rooms/client/components/RoundClock";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { bestRoundScore } from "~/modules/rooms/domain/score";

export function RevealPanel({ room }: { room: RoomDTO }) {
  const { reveal: t, lobby, final, options } = useDictionary();
  const format = useFormats();
  const advance = useApp((state) => state.advance);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const seconds = useSecondsLeft(room.phaseEndsAt);
  const reveal = room.reveals.at(-1);
  const mine = reveal?.results.find(({ playerId }) => playerId === room.meId);
  const best = bestRoundScore(room.options);
  const isLast = room.roundNumber >= room.roundCount;
  const next = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const hasNoFocus = document.activeElement === document.body;
    if (!isRoomBusy && hasNoFocus) next.current?.focus();
  }, [isRoomBusy]);

  if (!reveal) return undefined;

  return (
    <aside className="absolute inset-x-0 bottom-0 z-20 flex max-h-[46dvh] animate-rise flex-col rounded-t-2xl border-line border-t bg-surface shadow-2xl md:inset-x-auto md:top-20 md:bottom-auto md:left-4 md:max-h-[calc(100dvh-7rem)] md:w-[25rem] md:rounded-2xl md:border">
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 md:p-5">
        <div aria-live="polite" className="flex flex-col gap-1">
          <p className="text-fg-muted text-sm">{t.place}</p>
          <h2 className="text-title">
            <PlaceName place={reveal.place} />
          </h2>
          {reveal.place.spot && (
            <p className="text-fg-muted text-sm">{reveal.place.spot}</p>
          )}
        </div>
        {mine && (
          <div className="flex flex-col gap-2">
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-display font-semibold text-3xl text-primary-fg">
                {format.pointsInWords(mine.points)}
              </span>
              <span className="whitespace-nowrap text-fg-muted">
                {describeDistance(mine.distanceKm, format.distance, t)}
              </span>
            </p>
            <Meter share={mine.points / best} />
            <p className="flex justify-between gap-3 text-fg-muted text-sm">
              {formatText(final.outOf, { count: format.points(best) })}
              {mine.bonus > 0 && (
                <span className="flex items-center gap-1 text-warning">
                  <Zap aria-hidden="true" className="size-4 fill-current" />
                  {formatText(t.bonus, { points: format.points(mine.bonus) })}
                </span>
              )}
            </p>
          </div>
        )}
        {!room.isSolo && (
          <ol className="flex flex-col">
            {rankResults(reveal).map((result) => {
              const player = room.players.find(
                ({ id }) => id === result.playerId,
              );
              if (!player) return undefined;
              return (
                <li
                  className={cn(
                    "-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2",
                    player.id === room.meId && "bg-primary-soft",
                  )}
                  key={player.id}
                >
                  <Avatar className="text-xl" emoji={player.emoji} />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{player.name}</span>
                    {player.id === room.meId && (
                      <span className="text-fg-muted"> ({lobby.you})</span>
                    )}
                  </span>
                  <span className="text-fg-muted text-sm">
                    {describeDistance(result.distanceKm, format.distance, t)}
                  </span>
                  {result.bonus > 0 && player.id !== room.meId && (
                    <span className="flex items-center text-sm text-warning tabular-nums">
                      <Zap
                        aria-label={options.speed}
                        className="size-3.5 fill-current"
                      />
                      +{format.points(result.bonus)}
                    </span>
                  )}
                  <span className="w-14 text-right font-semibold tabular-nums">
                    {format.points(result.points)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        <a
          className="flex w-fit items-center gap-1.5 text-fg-muted text-sm hover:text-fg hover:underline"
          href={`https://www.youtube.com/watch?v=${reveal.credit.youtubeId}`}
          rel="noreferrer"
          target="_blank"
          title={reveal.credit.title}
        >
          {formatText(t.video, { channel: reveal.credit.channel })}
          <ExternalLink className="size-3.5" />
        </a>
      </div>
      <div className="flex items-center justify-between gap-3 border-line border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
        <span className="font-mono text-fg-muted text-sm tabular-nums">
          {seconds !== undefined && formatText(t.nextIn, { count: seconds })}
        </span>
        {isHost(room) ? (
          <Button
            ref={next}
            className="h-12! rounded-xl px-5 text-base"
            disabled={isRoomBusy}
            onClick={() => void advance()}
          >
            {isLast ? t.results : t.next}
            <ArrowRight />
          </Button>
        ) : (
          <span className="text-fg-muted text-sm">{t.goesOn}</span>
        )}
      </div>
    </aside>
  );
}
