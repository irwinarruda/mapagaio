import { Volume1, Volume2, VolumeX } from "lucide-react";
import {
  type TouchEvent as FingerEvent,
  type PointerEvent,
  useEffect,
  useRef,
} from "react";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { createTapReader } from "~/modules/rooms/client/app/utils/createTapReader";
import { readHeardVolume } from "~/modules/rooms/client/app/utils/readHeardVolume";

const QuietVolume = 50;
const Gestures = ["touchstart", "touchend", "click", "keydown"] as const;

export function SoundControl({ className }: { className: string }) {
  const { match: t } = useDictionary();
  const control = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const heard = useApp(readHeardVolume);
  const chosen = useApp(({ isMuted, volume }) => (isMuted ? 0 : volume));
  const isVolumeOpen = useApp((state) => state.isVolumeOpen);
  const hasSoundEffects = useApp((state) => state.hasSoundEffects);
  const toggleSound = useApp((state) => state.toggleSound);
  const changeVolume = useApp((state) => state.changeVolume);
  const openVolume = useApp((state) => state.openVolume);
  const closeVolume = useApp((state) => state.closeVolume);
  const toggleSoundEffects = useApp((state) => state.toggleSoundEffects);
  const retrySound = useApp((state) => state.retrySound);

  function touchButton(event: FingerEvent) {
    if (isVolumeOpen || !isTouchInside(event)) return;
    event.preventDefault();
    openVolume();
  }

  useEffect(() => {
    const isTap = createTapReader();
    function hearGesture(event: MouseEvent | TouchEvent | KeyboardEvent) {
      const target = event.target as Node;
      const canRetry = isTap(event) && !button.current?.contains(target);
      if (!control.current?.contains(target)) closeVolume();
      if (canRetry) retrySound();
    }
    const listening = new AbortController();
    const { signal } = listening;
    for (const gesture of Gestures) {
      window.addEventListener(gesture, hearGesture, { capture: true, signal });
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
        ref={button}
        size="icon"
        variant="ghost"
      >
        <SoundIcon heard={heard} />
      </Button>
      <div
        className={cn(
          "pointer-events-none absolute top-full right-0 z-10 pt-1.5 opacity-0 transition-opacity",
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
              onTouchEnd={retrySound}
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
          <button
            aria-checked={hasSoundEffects}
            className="group/effects flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md text-sm"
            onClick={toggleSoundEffects}
            onPointerUp={giveKeysBack}
            role="switch"
            type="button"
          >
            {t.soundEffects}
            <span className="flex w-9 rounded-full bg-line-control p-0.5 transition-colors group-aria-checked/effects:bg-primary">
              <span className="size-4 rounded-full bg-surface transition-transform group-aria-checked/effects:translate-x-4" />
            </span>
          </button>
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

function isTouchInside({ changedTouches, currentTarget }: FingerEvent) {
  const finger = changedTouches[0];
  if (!finger) return false;
  const under = document.elementFromPoint(finger.clientX, finger.clientY);
  return currentTarget.contains(under);
}

function giveKeysBack({
  pointerType,
  currentTarget,
}: PointerEvent<HTMLElement>) {
  if (pointerType === "mouse") currentTarget.blur();
}
