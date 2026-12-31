import { RotateCcw, SlidersHorizontal, Trophy } from "lucide-react";
import { useEffect } from "react";
import { ErrorNote } from "~/client/shared/components/ErrorNote";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useFormats } from "~/client/shared/hooks/useFormats";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import { describeDistance } from "~/modules/rooms/client/app/utils/distance";
import { findHost, isHost } from "~/modules/rooms/client/app/utils/players";
import {
  findLead,
  type RankedPlayer,
  rankPlayers,
  splitPodium,
  writeResult,
} from "~/modules/rooms/client/app/utils/ranking";
import { Avatar } from "~/modules/rooms/client/components/Avatar";
import { ChatPanel } from "~/modules/rooms/client/components/ChatPanel";
import { Meter } from "~/modules/rooms/client/components/Meter";
import { PlaceName } from "~/modules/rooms/client/components/PlaceName";
import { RoomHeader } from "~/modules/rooms/client/components/RoomHeader";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { maxMatchScore } from "~/modules/rooms/domain/score";
import { Confetti } from "./Confetti";
import { FinalMap } from "./FinalMap";
import { Podium } from "./Podium";
import { ShareResult } from "./ShareResult";

export function FinalScreen() {
  const { final: t, errors } = useDictionary();
  const format = useFormats();
  const room = useApp((state) => state.room);
  const roomError = useApp((state) => state.roomError);
  const isRoomBusy = useApp((state) => state.isRoomBusy);
  const startMatch = useApp((state) => state.startMatch);
  const advance = useApp((state) => state.advance);
  if (!room) return undefined;

  const ranking = rankPlayers(room.players);
  const { winners, podium, others } = splitPodium(ranking);
  const amHost = isHost(room);
  const host = findHost(room);
  const best = maxMatchScore(room.options);
  const result = room.isSolo
    ? formatText(t.soloShare, {
        points: format.points(ranking[0]?.total ?? 0),
        best: format.points(best),
      })
    : writeResult(podium, nameWinners(winners, t), format.points);

  return (
    <div className="flex min-h-dvh flex-col">
      <RoomHeader isSolo={room.isSolo} />
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pt-3 pb-safe lg:grid-cols-[minmax(0,1fr)_25rem] lg:px-8">
        <div className="flex min-w-0 flex-col gap-4 max-lg:contents">
          <section className="flex animate-rise flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-7">
            {room.isSolo ? (
              <SoloResult best={best} total={ranking[0]?.total ?? 0} />
            ) : (
              <>
                <Confetti />
                <Headline meId={room.meId} ranking={ranking} />
                <Podium meId={room.meId} players={podium} />
                {others.length > 0 && (
                  <Ranking meId={room.meId} players={others} />
                )}
              </>
            )}
            <ErrorNote code={roomError} messages={errors} />
            <div className="flex flex-wrap items-center gap-2.5 *:max-sm:w-full">
              {amHost && (
                <>
                  <Button
                    className="h-13! rounded-xl px-6 text-base"
                    disabled={isRoomBusy}
                    onClick={() => void startMatch()}
                  >
                    <RotateCcw />
                    {t.again}
                  </Button>
                  <Button
                    className="h-13! rounded-xl px-5 text-base"
                    disabled={isRoomBusy}
                    onClick={() => void advance()}
                    variant="secondary"
                  >
                    <SlidersHorizontal />
                    {t.change}
                  </Button>
                </>
              )}
              <ShareResult text={result} />
              {!amHost && (
                <p className="text-fg-muted" role="status">
                  {formatText(t.waitHost, { name: host?.name ?? "" })}
                </p>
              )}
            </div>
          </section>
          {!room.isSolo && room.settings.hasChat && (
            <section className="flex h-80 flex-col rounded-2xl border border-line bg-surface max-lg:order-last">
              <ChatPanel />
            </section>
          )}
        </div>
        <Places room={room} />
      </main>
    </div>
  );
}

function Headline({
  ranking,
  meId,
}: {
  ranking: readonly RankedPlayer[];
  meId: string;
}) {
  const { final: t } = useDictionary();
  const format = useFormats();
  const { winners } = splitPodium(ranking);
  const me = ranking.find(({ id }) => id === meId);
  const isAlone = winners.length === 1;
  const hasWon = me?.position === 1;
  const lead = findLead(ranking);

  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p className="text-fg-muted">{t.title}</p>
      <h1 className="wrap-anywhere text-4xl sm:text-5xl">
        {isAlone && hasWon ? t.youWin : nameWinners(winners, t)}
      </h1>
      {me && !hasWon && (
        <p className="text-fg-muted">
          {formatText(t.place, {
            position: me.position,
            count: ranking.length,
          })}
        </p>
      )}
      {hasWon && lead > 0 && (
        <p className="text-fg-muted">
          {formatText(t.lead, { points: format.pointsInWords(lead) })}
        </p>
      )}
    </div>
  );
}

function SoloResult({ total, best }: { total: number; best: number }) {
  const { final: t } = useDictionary();
  const format = useFormats();
  const soloBest = useApp((state) => state.soloBest);
  const saveSoloResult = useApp((state) => state.saveSoloResult);
  const share = total / best;
  const isRecord = share > 0 && share >= soloBest;

  useEffect(() => saveSoloResult(share), [saveSoloResult, share]);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-fg-muted">{t.soloTitle}</p>
      <h1 className="text-4xl text-primary-fg sm:text-5xl">
        {format.pointsInWords(total)}
      </h1>
      <Meter share={share} />
      <p className="text-fg-muted">
        {formatText(t.outOf, { count: format.points(best) })}
      </p>
      {isRecord && (
        <p className="flex items-center gap-2 font-medium text-success">
          <Trophy className="size-5" />
          {t.soloRecord}
        </p>
      )}
      {!isRecord && soloBest > 0 && (
        <p className="text-fg-muted">
          {formatText(t.soloBest, { share: format.percent(soloBest) })}
        </p>
      )}
    </div>
  );
}

function Ranking({
  players,
  meId,
}: {
  players: readonly RankedPlayer[];
  meId: string;
}) {
  const { lobby } = useDictionary();
  const format = useFormats();

  return (
    <ol className="flex max-h-88 flex-col overflow-y-auto">
      {players.map((player) => (
        <li
          className={cn(
            "flex min-h-13 shrink-0 items-center gap-3 border-line-subtle border-b px-3 last:border-0",
            player.id === meId && "rounded-lg bg-primary-soft",
          )}
          key={player.id}
        >
          <span className="w-6 text-center font-mono text-fg-muted">
            {player.position}
          </span>
          <Avatar className="text-2xl" emoji={player.emoji} />
          <span className="min-w-0 flex-1 truncate font-medium">
            {player.name}
            {player.id === meId && (
              <span className="font-normal text-fg-muted"> ({lobby.you})</span>
            )}
          </span>
          <span className="font-semibold tabular-nums">
            {format.points(player.total)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Places({ room }: { room: RoomDTO }) {
  const { final: t, reveal: words } = useDictionary();
  const format = useFormats();

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <FinalMap room={room} />
      <h2 className="px-5 pt-4 text-title-sm">{t.rounds}</h2>
      <ol className="flex flex-col px-5 pb-3">
        {room.reveals.map(({ roundId, place, results }, index) => {
          const mine = results.find(({ playerId }) => playerId === room.meId);
          return (
            <li
              className="flex min-h-14 items-center gap-3 border-line-subtle border-b py-2 last:border-0"
              key={roundId}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-raised font-mono text-sm">
                {index + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">
                  <PlaceName place={place} />
                </span>
                <span className="text-fg-muted text-sm">
                  {describeDistance(mine?.distanceKm, format.distance, words)}
                </span>
              </span>
              <span className="font-semibold tabular-nums">
                {format.points(mine?.points ?? 0)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function nameWinners(
  winners: readonly RankedPlayer[],
  t: { winner: string; tie: string; tieOfTwo: string },
) {
  const [first, second] = winners;
  const isTieOfTwo = winners.length === 2;
  if (isTieOfTwo) {
    return formatText(t.tieOfTwo, {
      one: first?.name ?? "",
      other: second?.name ?? "",
    });
  }
  if (winners.length > 1) return t.tie;
  return formatText(t.winner, { name: first?.name ?? "" });
}
