import { Volume1, Volume2, VolumeX } from "lucide-react";
import type { PointerEvent } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";

const QuietVolume = 50;

export function SoundControl({ className }: { className: string }) {
  const { match: t } = useDictionary();
  const heard = useApp(readHeardVolume);
  const toggleSound = useApp((state) => state.toggleSound);
  const changeVolume = useApp((state) => state.changeVolume);

  return (
    <div className="group/sound relative">
      <Button
        aria-label={heard === 0 ? t.unmute : t.mute}
        className={className}
        onClick={toggleSound}
        onPointerUp={giveKeysBack}
        size="icon"
        variant="ghost"
      >
        <SoundIcon heard={heard} />
      </Button>
      <div
        className={cn(
          "pointer-events-none absolute top-full right-0 pt-1.5 opacity-0 transition-opacity supports-[-webkit-touch-callout:none]:hidden",
          "group-hover/sound:pointer-events-auto group-hover/sound:opacity-100",
          "group-has-focus-visible/sound:pointer-events-auto group-has-focus-visible/sound:opacity-100",
          "pointer-coarse:group-focus-within/sound:pointer-events-auto pointer-coarse:group-focus-within/sound:opacity-100",
        )}
        data-testid="volume"
      >
        <div className="flex h-11 items-center gap-2 rounded-lg bg-surface px-3 shadow-md">
          <input
            aria-label={t.volume}
            className="h-8 w-32 cursor-pointer rounded-md accent-primary"
            max={100}
            min={0}
            onChange={(event) => changeVolume(event.target.valueAsNumber)}
            onPointerUp={giveKeysBack}
            type="range"
            value={heard}
          />
          <span
            aria-hidden="true"
            className="w-7 text-right font-mono text-sm tabular-nums"
          >
            {heard}
          </span>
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
