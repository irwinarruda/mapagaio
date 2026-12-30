import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { Input } from "~/client/shared/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "~/client/shared/components/ui/popover";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { emojis } from "~/modules/rooms/client/app/utils/emojis";
import { maxNameLength } from "~/modules/rooms/domain/profile";
import { Avatar } from "./Avatar";

const defaultEmoji = "🦜";

export function ProfileFields({ hasFocus = false }: { hasFocus?: boolean }) {
  const { profile: t } = useDictionary();
  const name = useApp((state) => state.nameDraft);
  const emoji = useApp((state) => state.emojiDraft) ?? defaultEmoji;
  const nameRequests = useApp((state) => state.nameRequests);
  const writeName = useApp((state) => state.writeName);
  const chooseEmoji = useApp((state) => state.chooseEmoji);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const isNameMissing = nameRequests > 0;

  useEffect(() => {
    if (nameRequests > 0) input.current?.focus();
  }, [nameRequests]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        <Popover onOpenChange={setOpen} open={open}>
          <PopoverTrigger
            render={
              <Button
                aria-label={`${t.emoji}: ${emoji}`}
                className="relative size-12! rounded-xl text-2xl"
                variant="secondary"
              >
                <Avatar emoji={emoji} />
                <span className="absolute -right-1.5 -bottom-1.5 grid size-5 place-items-center rounded-full border border-line bg-surface text-fg-muted">
                  <ChevronDown className="size-3.5" />
                </span>
              </Button>
            }
          />
          <PopoverContent align="start" className="w-84 p-3">
            <PopoverTitle>{t.chooseEmoji}</PopoverTitle>
            <div className="grid grid-cols-8 gap-0.5">
              {emojis.map((option) => (
                <button
                  aria-label={option}
                  aria-pressed={option === emoji}
                  className="grid aspect-square cursor-pointer place-items-center rounded-lg text-2xl transition-colors hover:bg-hover aria-pressed:bg-primary-soft aria-pressed:ring-1 aria-pressed:ring-line-strong"
                  key={option}
                  onClick={() => {
                    chooseEmoji(option);
                    setOpen(false);
                  }}
                  type="button"
                >
                  <Avatar emoji={option} />
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label className="text-fg-muted text-sm" htmlFor="player-name">
            {t.name}
          </label>
          <Input
            aria-describedby={isNameMissing ? "name-missing" : undefined}
            aria-invalid={isNameMissing}
            autoComplete="nickname"
            autoFocus={hasFocus}
            className="h-12! rounded-xl px-3.5 text-base!"
            id="player-name"
            maxLength={maxNameLength}
            name="name"
            onChange={(event) => writeName(event.target.value)}
            placeholder={t.namePlaceholder}
            ref={input}
            value={name}
          />
        </div>
      </div>
      {isNameMissing && (
        <p className="text-danger text-sm" id="name-missing" role="alert">
          {t.nameFirst}
        </p>
      )}
    </div>
  );
}
