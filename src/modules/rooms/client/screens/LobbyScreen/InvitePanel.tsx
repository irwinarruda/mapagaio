import { Check, Link2, Share2 } from "lucide-react";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";

export function InvitePanel({ code }: { code: string }) {
  const { lobby: t, meta } = useDictionary();
  const canShare = useApp((state) => state.canShare);
  const share = useApp((state) => state.share);
  const copyText = useApp((state) => state.copyText);
  const url = window.location.href;
  const isCopied = useApp((state) => state.copiedText === url);

  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h1 className="text-fg-muted text-sm">
        <span className="font-normal font-sans">{t.code}</span>
      </h1>
      <p
        className="select-all font-mono font-semibold text-4xl tracking-[0.16em]"
        data-testid="room-code"
      >
        {code}
      </p>
      <div className="mt-3 flex gap-2">
        <Button
          className="h-11! flex-1"
          onClick={() => void copyText(url)}
          variant="secondary"
        >
          {isCopied ? <Check className="text-success" /> : <Link2 />}
          <span aria-live="polite">{isCopied ? t.copied : t.copyLink}</span>
        </Button>
        {canShare() && (
          <Button
            aria-label={t.share}
            className="size-11!"
            onClick={() => void share({ title: meta.title, url })}
            size="icon"
            variant="secondary"
          >
            <Share2 />
          </Button>
        )}
      </div>
    </section>
  );
}
