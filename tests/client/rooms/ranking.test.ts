import {
  findLead,
  rankPlayers,
  splitPodium,
  writeResult,
} from "~/modules/rooms/client/app/utils/ranking";
import { createRoomDTO } from "~/tests/support/client-rooms";

function rank(...totals: number[]) {
  const [player] = createRoomDTO().players;
  if (!player) throw new Error("The room has no player.");
  return rankPlayers(
    totals.map((total, index) => ({
      ...player,
      id: `${index}`,
      name: `P${index}`,
      total,
    })),
  );
}

test("the best three stand on the podium and the others follow", () => {
  const ranking = rank(100, 400, 300, 200);
  const { winners, podium, others } = splitPodium(ranking);
  expect(winners.map(({ name }) => name)).toEqual(["P1"]);
  expect(podium.map(({ position }) => position)).toEqual([1, 2, 3]);
  expect(others).toMatchObject([{ name: "P0", position: 4 }]);
  expect(findLead(ranking)).toBe(100);
});

test("a tie shares the place, and the next one is skipped", () => {
  const ranking = rank(400, 400, 300);
  expect(ranking.map(({ position }) => position)).toEqual([1, 1, 3]);
  expect(splitPodium(ranking).winners).toHaveLength(2);
  expect(findLead(ranking)).toBe(0);
  expect(findLead(rank(400))).toBe(0);
});

test("the result to share gives each one the medal of their place", () => {
  const { podium } = splitPodium(rank(400, 400, 300));
  expect(writeResult(podium, "P0 and P1 tie!", String)).toBe(
    "🏆 P0 and P1 tie!\n🥇 🦜 P0: 400\n🥇 🦜 P1: 400\n🥉 🦜 P2: 300",
  );
});
