import { distanceKm, spreadKm } from "~/modules/rooms/domain/coordinates";
import { DefaultMatchOptions } from "~/modules/rooms/domain/match-options";
import {
  chooseScaleKm,
  MaxRoundScore,
  maxMatchScore,
  scoreGuess,
} from "~/modules/rooms/domain/score";

const recife = { lat: -8.0631, lng: -34.8711 };
const saoPaulo = { lat: -23.5505, lng: -46.6333 };
const tokyo = { lat: 35.6762, lng: 139.6503 };

function score(
  guess: { lat: number; lng: number },
  change: { scaleKm?: number; timeLeftShare?: number } = {},
) {
  const place = { ...recife, radiusKm: 2 };
  return scoreGuess({ guess, place, scaleKm: 2000, ...change });
}

describe("distance", () => {
  test("matches known distances", () => {
    expect(distanceKm(recife, saoPaulo)).toBeCloseTo(2128, -1.5);
    expect(distanceKm(recife, recife)).toBe(0);
  });

  test("is short across the antimeridian", () => {
    const west = { lat: -17, lng: 179.9 };
    const east = { lat: -17, lng: -179.9 };
    expect(distanceKm(west, east)).toBeLessThan(25);
  });
});

describe("spread", () => {
  test("is the widest distance, and stops looking once it is enough", () => {
    const places = [recife, saoPaulo, tokyo];
    const widest = distanceKm(saoPaulo, tokyo);
    expect(spreadKm(places, Number.POSITIVE_INFINITY)).toBeCloseTo(widest);
    const enough = spreadKm(places, 2_000);
    expect(enough).toBeCloseTo(distanceKm(recife, saoPaulo));
    expect(spreadKm([recife], 2_000)).toBe(0);
  });
});

describe("score", () => {
  test("gives every point inside the filmed area", () => {
    expect(score(recife).points).toBe(MaxRoundScore);
    expect(score({ lat: -8.07, lng: -34.88 }).points).toBe(MaxRoundScore);
  });

  test("falls with the distance and never below zero", () => {
    const near = score({ lat: -9, lng: -35.7 }).points;
    const sameCountry = score(saoPaulo).points;
    const otherSide = score(tokyo).points;
    expect(near).toBeGreaterThan(4500);
    expect(sameCountry).toBeGreaterThan(1000);
    expect(sameCountry).toBeLessThan(near);
    expect(otherSide).toBeGreaterThanOrEqual(0);
    expect(otherSide).toBeLessThan(20);
  });

  test("adds at most a tenth for speed", () => {
    expect(score(recife, { timeLeftShare: 1 }).points).toBe(5500);
    expect(score(recife, { timeLeftShare: 0 }).points).toBe(5000);
    expect(score(recife, { timeLeftShare: 1 }).bonus).toBe(500);
    expect(score(recife).bonus).toBe(0);
    expect(score(tokyo, { timeLeftShare: 1 }).points).toBeLessThan(20);
  });

  test("promises a best total that counts the bonus only when it exists", () => {
    const options = { ...DefaultMatchOptions, rounds: 3 as const };
    expect(maxMatchScore(options)).toBe(15_000);
    expect(maxMatchScore({ ...options, hasSpeedBonus: true })).toBe(16_500);
    expect(maxMatchScore({ ...options, hasSpeedBonus: true, seconds: 0 })).toBe(
      15_000,
    );
  });

  test("is stricter when the match covers less ground", () => {
    const world = chooseScaleKm([recife, tokyo]);
    const country = chooseScaleKm([recife, saoPaulo]);
    const city = chooseScaleKm([recife]);
    expect(world).toBe(2000);
    expect(country).toBeGreaterThan(200);
    expect(country).toBeLessThan(400);
    expect(city).toBe(40);
    expect(score(saoPaulo, { scaleKm: country }).points).toBeLessThan(50);
  });
});
