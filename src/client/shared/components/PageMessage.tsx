import type { ReactNode } from "react";
import { Mark } from "./Logo";

export function PageMessage({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <Mark />
        <h1 className="text-title">{title}</h1>
        <p className="text-fg-muted">{body}</p>
        <div className="mt-3">{children}</div>
      </div>
    </main>
  );
}
