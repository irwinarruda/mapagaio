import { cn } from "~/client/shared/components/ui/lib/utils";

export function Avatar({
  emoji,
  className,
}: {
  emoji?: string;
  className?: string;
}) {
  return (
    <span className={cn("avatar", className)}>
      <span>{emoji}</span>
    </span>
  );
}
