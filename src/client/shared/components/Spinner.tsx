import { LoaderCircle } from "lucide-react";
import { cn } from "~/client/shared/components/ui/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn("animate-spin", className)} />;
}
