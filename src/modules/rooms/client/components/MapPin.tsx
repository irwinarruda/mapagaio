import { Check } from "lucide-react";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { Avatar } from "./Avatar";

const PlayerColors = ["fill-pin-1", "fill-pin-2", "fill-pin-3", "fill-pin-4"];

export function playerColor(color: number) {
  return PlayerColors[color % PlayerColors.length];
}

export function MapPin({
  emoji,
  name,
  color,
  isMine = false,
}: {
  emoji?: string;
  name?: string;
  color?: number;
  isMine?: boolean;
}) {
  return (
    <div className="map-pin relative animate-pin-drop">
      <svg
        aria-hidden="true"
        className={cn(
          "h-13 w-10 drop-shadow-md",
          isMine ? "fill-pin-mine" : playerColor(color ?? 0),
        )}
        viewBox="0 0 40 52"
      >
        <path
          className="stroke-on-scrim"
          d="M20 2C10 2 2.5 9.6 2.5 19.300c0 11.800 12.600 20.900 16.100 30a1.500 1.500 0 0 0 2.800 0c3.500-9.100 16.100-18.200 16.100-30C37.500 9.600 30 2 20 2Z"
          strokeWidth="2.500"
        />
        <circle className="fill-on-scrim" cx="20" cy="19" r="12" />
      </svg>
      <Avatar
        className="absolute top-[1.1875rem] left-1/2 -translate-1/2 text-base"
        emoji={emoji}
      />
      {name && (
        <span className="absolute top-full left-1/2 mt-0.5 max-w-28 -translate-x-1/2 truncate rounded-md bg-surface/95 px-1.5 py-0.5 font-medium text-fg text-xs shadow-sm">
          {name}
        </span>
      )}
    </div>
  );
}

export function PlaceMark({ label }: { label?: string }) {
  return (
    <div className="map-pin relative animate-pin-drop">
      <span className="grid size-9 place-items-center rounded-full border-[3px] border-on-scrim bg-scrim shadow-lg">
        {label ? (
          <span className="font-display font-semibold text-sm text-on-scrim">
            {label}
          </span>
        ) : (
          <Check className="size-5 text-pin-place" strokeWidth={3.5} />
        )}
      </span>
    </div>
  );
}
