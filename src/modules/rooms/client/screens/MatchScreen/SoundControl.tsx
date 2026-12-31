import { Volume1, Volume2, VolumeX } from "lucide-react";
import { type PointerEvent, type TouchEvent, useEffect, useRef } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";
import { Taps } from "~/modules/rooms/client/app/utils/taps";

const QuietVolume = 50;

export function SoundControl({ className }: { className: string }) {
  const { match: t } = useDictionary();
  const control = useRef<HTMLDivElement>(null);
  const heard = useApp(readHeardVolume);
  const chosen = useApp(({ isMuted, volume }) => (isMuted ? 0 : volume));
  const isVolumeOpen = useApp((state) => state.isVolumeOpen);
  const toggleSound = useApp((state) => state.toggleSound);
  const changeVolume = useApp((state) => state.changeVolume);
  const openVolume = useApp((state) => state.openVolume);
  const closeVolume = useApp((state) => state.closeVolume);
  const retrySound = useApp((state) => state.retrySound);

  function touchButton(event: TouchEvent) {
    if (isVolumeOpen) return;
    event.preventDefault();
    openVolume();
  }

  useEffect(() => {
    function tapElsewhere({ target }: Event) {
      if (control.current?.contains(target as Node)) return;
      closeVolume();
      retrySound();
    }
    const listening = new AbortController();
    const { signal } = listening;
    for (const tap of Taps) {
      window.addEventListener(tap, tapElsewhere, { capture: true, signal });
    }
    return () => {
      listening.abort();
      closeVolume();
    };
  }, [closeVolume, retrySound]);

  return (
    <div className="group/sound relative" ref={control}>
      <Button
        aria-label={heard === 0 ? t.unmute : t.mute}
        className={className}
        onClick={toggleSound}
        onPointerUp={giveKeysBack}
        onTouchEnd={touchButton}
        size="icon"
        variant="ghost"
      >
        <SoundIcon heard={heard} />
      </Button>
      <div
        className={cn(
          "pointer-events-none absolute top-full right-0 pt-1.5 opacity-0 transition-opacity",
          "group-hover/sound:pointer-events-auto group-hover/sound:opacity-100",
          "group-has-focus-visible/sound:pointer-events-auto group-has-focus-visible/sound:opacity-100",
          isVolumeOpen && "pointer-events-auto opacity-100",
        )}
        data-testid="volume"
      >
        <div className="rounded-lg bg-surface px-3 shadow-md">
          <div className="flex h-11 items-center gap-2">
            <input
              aria-label={t.volume}
              className="h-8 w-32 cursor-pointer rounded-md accent-primary"
              max={100}
              min={0}
              onChange={(event) => changeVolume(event.target.valueAsNumber)}
              onPointerUp={giveKeysBack}
              onTouchEnd={(event) =>
                changeVolume(event.currentTarget.valueAsNumber)
              }
              type="range"
              value={chosen}
            />
            <span
              aria-hidden="true"
              className="w-7 text-right font-mono text-sm tabular-nums"
            >
              {chosen}
            </span>
          </div>
          <p className="hidden max-w-44 pb-2 text-fg-muted text-xs supports-[-webkit-touch-callout:none]:block">
            {t.volumeOnApple}
          </p>
        </div>
      </div>
    </div>
  );
}

function SoundIcon({ heard }: { heard: number }) {
  if (heard === 0) return <VolumeX />;

  return heard < QuietVolume ? <Volume1 /> : <Volume2 />;
}

function giveKeysBack({
  pointerType,
  currentTarget,
}: PointerEvent<HTMLElement>) {
  if (pointerType === "mouse") currentTarget.blur();
}
