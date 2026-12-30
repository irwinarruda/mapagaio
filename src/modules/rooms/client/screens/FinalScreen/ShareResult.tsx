import { Check, Share2 } from "lucide-react";
import { Button } from "~/client/shared/components/ui/button";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";

export function ShareResult({ text }: { text: string }) {
  const { final: t, home } = useDictionary();
  const canShare = useApp((state) => state.canShare);
  const share = useApp((state) => state.share);
  const copyText = useApp((state) => state.copyText);
  const message = `${text}\n\n${home.title} ${window.location.origin}`;
  const isCopied = useApp((state) => state.copiedText === message);

  return (
    <Button
      className="h-13! rounded-xl px-5 text-base"
      onClick={() =>
        void (canShare() ? share({ text: message }) : copyText(message))
      }
      variant="secondary"
    >
      {isCopied ? <Check className="text-success" /> : <Share2 />}
      <span aria-live="polite">{isCopied ? t.copied : t.share}</span>
    </Button>
  );
}
