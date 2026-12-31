import { Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";

const HurrySeconds = 10;
const SpokenSeconds = [30, 10, 5];

export function useSecondsLeft(endsAt?: number) {
  const clockOffsetMs = useApp((state) => state.clockOffsetMs);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === undefined) return;
    const end = endsAt - clockOffsetMs;
    function look() {
      const next = Date.now();
      setNow((shown) =>
        countSeconds(end, shown) === countSeconds(end, next) ? shown : next,
      );
    }
    look();
    const timer = setInterval(look, 200);
    return () => clearInterval(timer);
  }, [clockOffsetMs, endsAt]);

  if (endsAt === undefined) return undefined;

  return countSeconds(endsAt - clockOffsetMs, now);
}

function countSeconds(end: number, now: number) {
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export function RoundClock({ endsAt }: { endsAt?: number }) {
  const { match: t } = useDictionary();
  const seconds = useSecondsLeft(endsAt);
  const isHurry = seconds !== undefined && seconds <= HurrySeconds;

  return (
    <div
      className={cn(
        "flex h-11 min-w-18 items-center justify-center gap-2 rounded-lg px-2.5 sm:min-w-24 sm:px-3 font-mono font-semibold text-lg tabular-nums shadow-md transition-colors",
        isHurry
          ? "bg-danger-solid text-on-danger motion-safe:animate-pulse"
          : "bg-surface/95 text-fg",
      )}
      title={seconds === undefined ? t.noLimit : t.timeLeft}
    >
      <Timer aria-hidden="true" className="hidden size-4 opacity-70 sm:block" />
      <span role="timer">
        {seconds === undefined ? "∞" : formatClock(seconds)}
      </span>
      <span aria-live="assertive" className="sr-only">
        {seconds !== undefined && SpokenSeconds.includes(seconds)
          ? formatText(t.seconds, { count: seconds })
          : ""}
      </span>
    </div>
  );
}

function formatClock(seconds: number) {
  const rest = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${rest}`;
}
