import type { Dictionary } from "~/client/shared/i18n/dictionary";

export function ErrorNote({
  code,
  messages,
}: {
  code?: string;
  messages: Dictionary["errors"];
}) {
  if (!code) return undefined;

  return (
    <p
      className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-danger text-sm"
      role="alert"
    >
      {isKnown(code, messages) ? messages[code] : messages.unknown}
    </p>
  );
}

function isKnown(
  code: string,
  messages: Dictionary["errors"],
): code is keyof Dictionary["errors"] {
  return Object.hasOwn(messages, code);
}
