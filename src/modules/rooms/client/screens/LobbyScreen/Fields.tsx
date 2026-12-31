import type { ReactNode } from "react";
import { cn } from "~/client/shared/components/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/client/shared/components/ui/select";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-fg-muted text-sm">{label}</span>
      {children}
    </div>
  );
}

export function NumberSelect<Value extends number>({
  label,
  value,
  values,
  format,
  onChoose,
}: {
  label: string;
  value: Value;
  values: readonly Value[];
  format: (value: Value) => string;
  onChoose: (value: Value) => void;
}) {
  return (
    <Select
      items={values.map((option) => ({ value: option, label: format(option) }))}
      onValueChange={(next) => {
        const chosen = values.find((option) => option === next);
        if (chosen !== undefined) onChoose(chosen);
      }}
      value={value}
    >
      <SelectTrigger aria-label={label} className="h-11! w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {values.map((option) => (
          <SelectItem key={option} value={option}>
            {format(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SwitchRow({
  label,
  hint,
  icon,
  isOn,
  isDisabled = false,
  onSwitch,
}: {
  label: string;
  hint: string;
  icon: ReactNode;
  isOn: boolean;
  isDisabled?: boolean;
  onSwitch: (isOn: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 items-center gap-3",
        isDisabled ? "opacity-60" : "cursor-pointer",
      )}
    >
      {icon}
      <span className="flex flex-1 flex-col">
        <span className="font-medium text-sm">{label}</span>
        <span className="text-fg-muted text-sm">{hint}</span>
      </span>
      <input
        checked={isOn}
        className="size-5 accent-primary"
        disabled={isDisabled}
        onChange={(event) => onSwitch(event.target.checked)}
        type="checkbox"
      />
    </label>
  );
}
