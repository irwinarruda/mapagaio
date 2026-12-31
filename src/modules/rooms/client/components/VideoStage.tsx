import { MoveHorizontal, Play, RotateCcw, VideoOff } from "lucide-react";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Mark } from "~/client/shared/components/Logo";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { Picture } from "~/modules/rooms/client/app/entities/Picture";

export function VideoStage({ title }: { title: string }) {
  const { match: t } = useDictionary();
  const host = useRef<HTMLDivElement>(null);
  const roundId = useApp((state) => state.room?.round?.id);
  const picture = useApp((state) => state.picture);
  const showVideo = useApp((state) => state.showVideo);
  const playVideo = useApp((state) => state.playVideo);
  const closeVideo = useApp((state) => state.closeVideo);

  function show() {
    if (host.current) void showVideo(host.current, t.loading);
  }

  useEffect(() => closeVideo, [closeVideo]);

  useEffect(show, [roundId]);

  return (
    <LookAround isPlaying={picture === Picture.Playing} roundId={roundId}>
      <div className="video-frame pointer-events-none" ref={host} />
      <div
        className={cn(
          "absolute inset-0 grid place-items-center bg-page transition-opacity duration-500",
          picture === Picture.Playing && "pointer-events-none opacity-0",
        )}
        data-testid="video-cover"
        inert={picture === Picture.Playing}
      >
        {picture === Picture.Failed ? (
          <div className="flex max-w-xs flex-col items-center gap-3 p-6 text-center">
            <VideoOff className="size-8 text-fg-muted" />
            <p className="font-display font-semibold text-title-sm">
              {t.videoFailed}
            </p>
            <p className="text-fg-muted text-sm">{t.videoFailedBody}</p>
            <Button onClick={show} variant="secondary">
              <RotateCcw />
              {t.retry}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <Mark isLoading />
            <div className="flex flex-col gap-1">
              <p className="font-display font-semibold text-title">{title}</p>
              <p className="text-fg-muted">
                {picture === Picture.Blocked ? t.videoBlocked : t.loading}
              </p>
            </div>
            {picture === Picture.Blocked && (
              <Button onClick={playVideo}>
                <Play />
                {t.tapToPlay}
              </Button>
            )}
          </div>
        )}
      </div>
    </LookAround>
  );
}

function LookAround({
  isPlaying,
  roundId,
  children,
}: {
  isPlaying: boolean;
  roundId?: number;
  children: ReactNode;
}) {
  const { match: t } = useDictionary();
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ from: number; pan: number }>(undefined);
  const [pan, setPan] = useState(0);
  const [hasLooked, setHasLooked] = useState(false);

  function limit(next: number) {
    const { clientWidth = 0, clientHeight = 0 } = frame.current ?? {};
    const spare = Math.max(0, (clientHeight * 16) / 9 - clientWidth) / 2;
    return Math.max(-spare, Math.min(spare, next));
  }

  function turn(event: PointerEvent) {
    if (!drag.current) return;
    setPan(limit(drag.current.pan + event.clientX - drag.current.from));
    setHasLooked(true);
  }

  useEffect(() => {
    if (roundId !== undefined) setPan(0);
  }, [roundId]);

  return (
    <div
      className="@container-size absolute inset-0 touch-none select-none overflow-hidden bg-scrim portrait:cursor-grab"
      onPointerCancel={() => {
        drag.current = undefined;
      }}
      onPointerDown={(event) => {
        if (!isPlaying) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { from: event.clientX, pan };
      }}
      onPointerMove={turn}
      onPointerUp={() => {
        drag.current = undefined;
      }}
      ref={frame}
      style={{ "--pan": `${pan}px` } as CSSProperties}
    >
      {children}
      {isPlaying && !hasLooked && (
        <p className="pointer-events-none absolute bottom-52 left-1/2 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-lg bg-scrim/70 px-3 py-1.5 text-sm text-on-scrim portrait:flex">
          <MoveHorizontal className="size-4" />
          {t.lookAround}
        </p>
      )}
    </div>
  );
}
