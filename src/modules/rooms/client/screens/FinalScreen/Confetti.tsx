import type { CSSProperties } from "react";
import { cn } from "~/client/shared/components/ui/lib/utils";

const colors = [
  "bg-primary",
  "bg-pin-1",
  "bg-warning-solid",
  "bg-pin-2",
  "bg-pin-3",
  "bg-pin-4",
];

const pieces = Array.from({ length: 42 }, (_, index) => ({
  color: colors[index % colors.length],
  isRound: index % 4 === 0,
  style: {
    "--left": `${(index * 37 + 5) % 100}%`,
    "--delay": `${1.2 + (index % 9) * 0.11}s`,
    "--duration": `${2.4 + (index % 5) * 0.35}s`,
    "--drift": `${((index * 53) % 17) - 8}vw`,
    "--turn": `${360 + ((index * 71) % 5) * 180}deg`,
  } as CSSProperties,
}));

export function Confetti() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden"
    >
      {pieces.map(({ color, isRound, style }) => (
        <span
          className={cn("confetti", color, isRound && "rounded-full")}
          key={style["--left" as keyof CSSProperties]}
          style={style}
        />
      ))}
    </div>
  );
}
