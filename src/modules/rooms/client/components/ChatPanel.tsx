import { SendHorizontal, X } from "lucide-react";
import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { Input } from "~/client/shared/components/ui/input";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import type { Dictionary } from "~/client/shared/i18n/dictionary";
import { useApp } from "~/client/shared/stores/app";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import type { MessageDTO } from "~/modules/rooms/contracts/http/room";
import { maxMessageLength } from "~/modules/rooms/domain/room";
import { MessageKind } from "~/modules/rooms/domain/room-phase";

const followingPx = 80;

export function ChatPanel({
  className,
  onClose,
}: {
  className?: string;
  onClose?: () => void;
}) {
  const { chat: t } = useDictionary();
  const messages = useApp((state) => state.room?.messages) ?? [];
  const meId = useApp((state) => state.room?.meId);
  const sendMessage = useApp((state) => state.sendMessage);
  const readMessages = useApp((state) => state.readMessages);
  const text = useApp((state) => state.chatDraft);
  const setText = useApp((state) => state.writeDraft);
  const isFollowing = useRef(true);
  const [isInView, setIsInView] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const last = messages.at(-1);
  const lastId = last?.id;
  const isLastMine = last?.playerId === meId;

  useEffect(() => {
    if (!list.current) return;
    const observer = new IntersectionObserver(([entry]) =>
      setIsInView(entry?.isIntersecting ?? false),
    );
    observer.observe(list.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (lastId === undefined || !(isFollowing.current || isLastMine)) return;
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [isLastMine, lastId]);

  useEffect(() => {
    if (lastId !== undefined && isInView) readMessages();
  }, [isInView, lastId, readMessages]);

  function send(event: SubmitEvent) {
    event.preventDefault();
    const message = text.trim();
    if (message) void sendMessage(message);
  }

  return (
    <section
      aria-label={t.title}
      className={cn("flex min-h-0 flex-1 flex-col", className)}
    >
      <header className="flex min-h-12 items-center justify-between border-line-subtle border-b px-4">
        <h2 className="text-title-sm">{t.title}</h2>
        {onClose && (
          <Button
            aria-label={t.close}
            className="-mr-2.5 size-11!"
            onClick={onClose}
            size="icon"
            variant="ghost"
          >
            <X />
          </Button>
        )}
      </header>
      <div
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3"
        onScroll={({ currentTarget: box }) => {
          const hiddenPx = box.scrollHeight - box.scrollTop - box.clientHeight;
          isFollowing.current = hiddenPx < followingPx;
        }}
        ref={list}
        role="log"
      >
        <div className="flex min-h-full flex-col justify-end gap-2">
          {messages.map((message) =>
            message.kind === MessageKind.Text ? (
              <Bubble
                isMine={message.playerId === meId}
                key={message.id}
                message={message}
              />
            ) : (
              <p className="text-center text-fg-muted text-xs" key={message.id}>
                <Avatar emoji={message.emoji} /> {message.name}{" "}
                {describeEvent(message.kind, t)}
              </p>
            ),
          )}
        </div>
      </div>
      <form className="flex gap-2 border-line border-t p-3" onSubmit={send}>
        <Input
          aria-label={t.placeholder}
          autoComplete="off"
          className="h-11!"
          enterKeyHint="send"
          maxLength={maxMessageLength}
          onChange={(event) => setText(event.target.value)}
          placeholder={t.placeholder}
          value={text}
        />
        <Button
          aria-label={t.send}
          className="size-11!"
          disabled={!text.trim()}
          size="icon"
          type="submit"
          variant="secondary"
        >
          <SendHorizontal />
        </Button>
      </form>
    </section>
  );
}

function Bubble({ message, isMine }: { message: MessageDTO; isMine: boolean }) {
  return (
    <div className={cn("flex items-end gap-2", isMine && "flex-row-reverse")}>
      <Avatar className="mb-1 text-xl" emoji={message.emoji} />
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-3 py-1.5",
          isMine ? "rounded-br-sm bg-primary-soft" : "rounded-bl-sm bg-raised",
        )}
      >
        <p className={cn("text-fg-muted text-xs", isMine && "sr-only")}>
          {message.name}
        </p>
        <p className="wrap-anywhere text-sm">{message.text}</p>
      </div>
    </div>
  );
}

function describeEvent(kind: MessageKind, t: Dictionary["chat"]) {
  if (kind === MessageKind.Joined) return t.joined;
  if (kind === MessageKind.Left) return t.left;
  return t.isHost;
}
