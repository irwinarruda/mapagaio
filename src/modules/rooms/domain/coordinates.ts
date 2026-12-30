export interface Coordinates {
  lat: number;
  lng: number;
}

const earthRadiusKm = 6371;

export function distanceKm(from: Coordinates, to: Coordinates) {
  const latitude = toRadians(to.lat - from.lat);
  const longitude = toRadians(to.lng - from.lng);
  const chord =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(toRadians(from.lat)) *
      Math.cos(toRadians(to.lat)) *
      Math.sin(longitude / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(chord)));
}

export function spreadKm(points: readonly Coordinates[], enoughKm: number) {
  let widest = 0;
  for (const [index, from] of points.entries()) {
    for (const to of points.slice(index + 1)) {
      widest = Math.max(widest, distanceKm(from, to));
      if (widest >= enoughKm) return widest;
    }
  }
  return widest;
}

function toRadians(degrees: number) {
  return (degrees * Math.PI) / 180;
}
