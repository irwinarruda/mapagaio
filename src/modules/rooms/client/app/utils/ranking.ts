import { labelPlayer } from "~/modules/rooms/client/app/utils/players";
import type { PlayerDTO, RevealDTO } from "~/modules/rooms/contracts/http/room";

const podiumPlaces = 3;
const medals = ["🥇", "🥈", "🥉"];

export function rankPlayers(players: readonly PlayerDTO[]) {
  const ranking = [...players].sort((one, other) => other.total - one.total);
  return ranking.map((player) => ({
    ...player,
    position: ranking.filter(({ total }) => total > player.total).length + 1,
  }));
}
export type RankedPlayer = ReturnType<typeof rankPlayers>[number];

export function splitPodium(ranking: readonly RankedPlayer[]) {
  return {
    winners: ranking.filter(({ position }) => position === 1),
    podium: ranking.slice(0, podiumPlaces),
    others: ranking.slice(podiumPlaces),
  };
}

export function findLead(ranking: readonly RankedPlayer[]) {
  const [first, second] = ranking;
  return first && second ? first.total - second.total : 0;
}

export function writeResult(
  podium: readonly RankedPlayer[],
  headline: string,
  formatPoints: (points: number) => string,
) {
  const lines = podium.map(
    (player) =>
      `${medals[player.position - 1]} ${labelPlayer(player)}: ${formatPoints(player.total)}`,
  );
  return [`🏆 ${headline}`, ...lines].join("\n");
}

export function rankResults({ results }: RevealDTO) {
  return [...results].sort((one, other) => other.points - one.points);
}
