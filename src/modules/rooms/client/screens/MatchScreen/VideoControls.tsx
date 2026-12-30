import { RotateCcw, RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { readShortcut } from "~/client/shared/utils/shortcut";
import { Picture } from "~/modules/rooms/client/app/entities/Picture";
import { skipSeconds } from "~/modules/rooms/client/app/services/VideoService";
import { VideoControl } from "~/modules/rooms/domain/match-options";

const keys = new Map([
  ["ArrowLeft", -skipSeconds],
  ["ArrowRight", skipSeconds],
]);

export function VideoControls({
  controls,
}: {
  controls: readonly VideoControl[];
}) {
  const { match: t } = useDictionary();
  const { locale } = usePrefs();
  const picture = useApp((state) => state.picture);
  const speed = useApp((state) => state.speed);
  const changeSpeed = useApp((state) => state.changeSpeed);
  const skipVideo = useApp((state) => state.skipVideo);
  const canSkip = controls.includes(VideoControl.Skip);
  const canChangeSpeed = controls.includes(VideoControl.Speed);
  const isIdle = picture !== Picture.Playing;
  const shownSpeed = new Intl.NumberFormat(locale).format(speed);

  useEffect(() => {
    function pressKey(event: KeyboardEvent) {
      const key = readShortcut(event) ?? "";
      if (key === "s" && !event.repeat) changeSpeed();
      const seconds = keys.get(key);
      if (seconds) skipVideo(seconds);
    }
    window.addEventListener("keydown", pressKey);
    return () => window.removeEventListener("keydown", pressKey);
  }, [changeSpeed, skipVideo]);

  if (!canSkip && !canChangeSpeed) return undefined;

  return (
    <div className="flex gap-0.5 rounded-lg bg-surface/95 shadow-md max-md:portrait:flex-col">
      {canSkip && (
        <Button
          aria-keyshortcuts="ArrowLeft"
          aria-label={t.back}
          className="size-11!"
          disabled={isIdle}
          onClick={() => skipVideo(-skipSeconds)}
          size="icon"
          title={t.back}
          variant="ghost"
        >
          <SkipIcon icon={RotateCcw} />
        </Button>
      )}
      {canChangeSpeed && (
        <Button
          aria-keyshortcuts="s"
          aria-label={formatText(t.speed, { speed: shownSpeed })}
          className="size-11! font-mono font-semibold tabular-nums"
          disabled={isIdle}
          onClick={changeSpeed}
          size="icon"
          title={formatText(t.speed, { speed: shownSpeed })}
          variant="ghost"
        >
          {shownSpeed}×
        </Button>
      )}
      {canSkip && (
        <Button
          aria-keyshortcuts="ArrowRight"
          aria-label={t.ahead}
          className="size-11!"
          disabled={isIdle}
          onClick={() => skipVideo(skipSeconds)}
          size="icon"
          title={t.ahead}
          variant="ghost"
        >
          <SkipIcon icon={RotateCw} />
        </Button>
      )}
    </div>
  );
}

function SkipIcon({ icon: Icon }: { icon: typeof RotateCcw }) {
  return (
    <span className="relative grid place-items-center">
      <Icon className="size-7" strokeWidth={1.75} />
      <span className="absolute font-mono font-semibold text-[0.65rem]">
        {skipSeconds}
      </span>
    </span>
  );
}
