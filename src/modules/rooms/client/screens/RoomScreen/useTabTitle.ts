import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePageTitle } from "~/client/shared/hooks/usePageTitle";
import { formatText } from "~/client/shared/utils/formatText";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";

export function useTabTitle(room?: RoomDTO) {
  const { tab: t } = useDictionary();
  usePageTitle(room && describe(room));

  function describe({ phase, isSolo, players, ...round }: RoomDTO) {
    if (phase === RoomPhase.Finished) return t.finished;
    if (phase !== RoomPhase.Lobby) {
      return formatText(t.round, {
        number: round.roundNumber,
        count: round.roundCount,
      });
    }
    if (isSolo) return undefined;
    return formatText(t.lobby, { count: players.length });
  }
}
