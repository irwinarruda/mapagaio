import { Link } from "@tanstack/react-router";
import { cn } from "~/client/shared/components/ui/lib/utils";

const narrowPhone = "(width < 24rem)";
const modes = [
  { mode: "light", shown: "theme-light-only" },
  { mode: "dark", shown: "theme-dark-only" },
];

export function Logo({ hasButtonsBeside = false }) {
  return (
    <span className="shrink-0">
      {modes.map(({ mode, shown }) => (
        <picture className={shown} key={mode}>
          {hasButtonsBeside && (
            <source media={narrowPhone} srcSet={`/brand/mark-${mode}.svg`} />
          )}
          <img
            alt="Mapagaio"
            className="h-9 w-auto"
            src={`/brand/logo-${mode}.svg`}
          />
        </picture>
      ))}
    </span>
  );
}

export function HomeLogo({ hasButtonsBeside }: { hasButtonsBeside?: boolean }) {
  return (
    <Link className="rounded-md" to="/">
      <Logo hasButtonsBeside={hasButtonsBeside} />
    </Link>
  );
}

export function Mark({
  label = "",
  isLoading = false,
}: {
  label?: string;
  isLoading?: boolean;
}) {
  return (
    <span className={cn(isLoading && "logo-shimmer")}>
      {modes.map(({ mode, shown }) => (
        <img
          alt={label}
          className={cn("size-20", shown)}
          key={mode}
          src={`/brand/mark-${mode}.svg`}
        />
      ))}
    </span>
  );
}

export function AppIcon({ className }: { className?: string }) {
  return <img alt="" className={className} src="/brand/icon.svg" />;
}

export const iconLinks = [
  { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
  { rel: "icon", type: "image/svg+xml", href: "/brand/icon.svg" },
  { rel: "apple-touch-icon", href: "/brand/apple-touch-icon.png" },
];
