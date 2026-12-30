import { MessageCircle } from "lucide-react";

export function ChatIcon({ isUnread }: { isUnread: boolean }) {
  return (
    <span className="relative">
      <MessageCircle className="size-5" />
      {isUnread && (
        <span className="absolute -top-1.5 -right-1.5 size-2.5 rounded-full bg-danger-solid ring-2 ring-surface" />
      )}
    </span>
  );
}
