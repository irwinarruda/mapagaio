import { type Coordinates, distanceKm, spreadKm } from "./coordinates";
import type { MatchOptions } from "./match-options";

export const maxRoundScore = 5000;
const worldScaleKm = 2000;
const smallestScaleKm = 40;
const scalesPerArea = 7.5;
const speedBonusShare = 0.1;

export function chooseScaleKm(places: readonly Coordinates[]) {
  const spread = spreadKm(places, worldScaleKm * scalesPerArea);
  const scale = spread / scalesPerArea;
  return Math.min(worldScaleKm, Math.max(smallestScaleKm, scale));
}

export function bestRoundScore({ seconds, hasSpeedBonus }: MatchOptions) {
  const canEarnBonus = hasSpeedBonus && seconds > 0;
  const bonusShare = canEarnBonus ? speedBonusShare : 0;
  return Math.round(maxRoundScore * (1 + bonusShare));
}

export function maxMatchScore(options: MatchOptions) {
  return options.rounds * bestRoundScore(options);
}

interface ScoreInput {
  guess: Coordinates;
  place: Coordinates & { radiusKm: number };
  scaleKm: number;
  timeLeftShare?: number;
}

export function scoreGuess({
  guess,
  place,
  scaleKm,
  timeLeftShare = 0,
}: ScoreInput) {
  const distance = distanceKm(guess, place);
  const missedBy = Math.max(0, distance - place.radiusKm);
  const earned = maxRoundScore * Math.exp(-missedBy / scaleKm);
  const points = Math.round(earned * (1 + speedBonusShare * timeLeftShare));
  const bonus = points - Math.round(earned);
  return { distanceKm: distance, points, bonus };
}
