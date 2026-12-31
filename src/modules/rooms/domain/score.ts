import { type Coordinates, distanceKm, spreadKm } from "./coordinates";
import type { MatchOptions } from "./match-options";

export const MaxRoundScore = 5000;
const WorldScaleKm = 2000;
const SmallestScaleKm = 40;
const ScalesPerArea = 7.5;
const SpeedBonusShare = 0.1;

export function chooseScaleKm(places: readonly Coordinates[]) {
  const spread = spreadKm(places, WorldScaleKm * ScalesPerArea);
  const scale = spread / ScalesPerArea;
  return Math.min(WorldScaleKm, Math.max(SmallestScaleKm, scale));
}

export function bestRoundScore({ seconds, hasSpeedBonus }: MatchOptions) {
  const canEarnBonus = hasSpeedBonus && seconds > 0;
  const bonusShare = canEarnBonus ? SpeedBonusShare : 0;
  return Math.round(MaxRoundScore * (1 + bonusShare));
}

export function maxMatchScore(options: MatchOptions) {
  return options.rounds * bestRoundScore(options);
}

type ScoreInput = {
  guess: Coordinates;
  place: Coordinates & { radiusKm: number };
  scaleKm: number;
  timeLeftShare?: number;
};

export function scoreGuess({
  guess,
  place,
  scaleKm,
  timeLeftShare = 0,
}: ScoreInput) {
  const distance = distanceKm(guess, place);
  const missedBy = Math.max(0, distance - place.radiusKm);
  const earned = MaxRoundScore * Math.exp(-missedBy / scaleKm);
  const points = Math.round(earned * (1 + SpeedBonusShare * timeLeftShare));
  const bonus = points - Math.round(earned);
  return { distanceKm: distance, points, bonus };
}
