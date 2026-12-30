import { Check, MapPinned, Maximize2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";

export function GuessActions({ room }: { room: RoomDTO }) {
  const { match: t } = useDictionary();
  const guess = useApp((state) => state.guess);
  const isMapOpen = useApp((state) => state.isMapOpen);
  const openMap = useApp((state) => state.openMap);
  const confirmGuess = useApp((state) => state.confirmGuess);
  const main = useRef<HTMLButtonElement>(null);
  const wasMapOpen = useRef(false);

  useEffect(() => {
    const { activeElement, body } = document;
    const hasLostFocus =
      activeElement === body || Boolean(activeElement?.closest("[inert]"));
    if (wasMapOpen.current && !isMapOpen && hasLostFocus) main.current?.focus();
    wasMapOpen.current = isMapOpen;
  }, [isMapOpen]);

  const left = room.players.filter(
    ({ isOnline, hasGuessed }) => isOnline && !hasGuessed,
  ).length;

  if (guess?.isConfirmed) {
    return (
      <div className="guess-actions" data-open="false">
        <p
          className="flex min-h-13 w-full items-center gap-2.5 rounded-xl bg-surface/95 px-3.5 py-2 text-sm shadow-lg"
          role="status"
        >
          <Check className="size-5 shrink-0 text-success" />
          <span className="flex flex-col">
            <span className="font-medium">{t.confirmed}</span>
            {left > 0 && (
              <span className="text-fg-muted">
                {left === 1
                  ? t.waitingOne
                  : formatText(t.waiting, { count: left })}
              </span>
            )}
          </span>
        </p>
      </div>
    );
  }

  return (
    <>
      {!isMapOpen && (
        <button
          aria-label={t.openMap}
          className="small-map-button group/small"
          onClick={openMap}
          type="button"
        >
          <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-surface/95 text-fg shadow-sm transition-transform group-hover/small:scale-110">
            <Maximize2 className="size-4" />
          </span>
        </button>
      )}
      <div className="guess-actions" data-open={isMapOpen}>
        {isMapOpen && !guess && (
          <p className="w-full rounded-xl bg-surface/95 px-4 py-3.5 text-center font-medium shadow-lg">
            <span className="group-has-[canvas:focus-visible]/match:hidden">
              <span className="pointer-fine:hidden">{t.mapHint}</span>
              <span className="hidden pointer-fine:inline">
                {t.mapHintMouse}
              </span>
            </span>
            <span className="sr-only group-has-[canvas:focus-visible]/match:not-sr-only">
              {t.mapHintKeys}
            </span>
          </p>
        )}
        {(guess || !isMapOpen) && (
          <Button
            className={cn(
              "h-13! w-full rounded-xl font-display text-base shadow-lg",
              isMapOpen && "h-14! text-lg",
            )}
            ref={main}
            onClick={() => (guess ? void confirmGuess() : openMap())}
          >
            {guess ? (
              <Check className="size-5!" />
            ) : (
              <MapPinned className="size-5!" />
            )}
            {guess ? t.confirm : t.guess}
          </Button>
        )}
      </div>
    </>
  );
}
