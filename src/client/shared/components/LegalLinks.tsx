import { Link } from "@tanstack/react-router";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";

export function LegalLinks({ className }: { className?: string }) {
  const { legal } = useDictionary();

  return (
    <nav
      aria-label={legal.nav}
      className={cn("flex items-center gap-3", className)}
    >
      <Link
        activeProps={{ className: "text-fg underline underline-offset-4" }}
        className="rounded-sm hover:text-fg hover:underline hover:underline-offset-4"
        to="/terms"
      >
        {legal.terms}
      </Link>
      <Link
        activeProps={{ className: "text-fg underline underline-offset-4" }}
        className="rounded-sm hover:text-fg hover:underline hover:underline-offset-4"
        to="/privacy"
      >
        {legal.privacy}
      </Link>
    </nav>
  );
}
