import type { ReactNode } from "react";
import { cn } from "~/client/shared/components/ui/lib/utils";

interface ToggleOption<Value extends string> {
  value: Value;
  label: string;
  icon?: ReactNode;
}

export function ToggleGroup<Value extends string>({
  label,
  options,
  values,
  onToggle,
}: {
  label: string;
  options: readonly ToggleOption<Value>[];
  values: readonly Value[];
  onToggle: (value: Value) => void;
}) {
  return (
    <fieldset
      aria-label={label}
      className="flex min-w-0 gap-0.5 rounded-lg border border-line bg-raised p-0.5"
    >
      {options.map((option) => {
        const isPressed = values.includes(option.value);
        return (
          <button
            aria-pressed={isPressed}
            className={cn(
              "flex h-10 pointer-fine:h-8 min-w-0 flex-1 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-1.5 font-medium text-sm transition-colors",
              isPressed
                ? "bg-primary-soft text-primary-fg"
                : "text-fg-muted hover:text-fg",
            )}
            key={option.value}
            onClick={() => onToggle(option.value)}
            type="button"
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}
