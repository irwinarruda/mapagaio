import { formatText } from "~/client/shared/utils/formatText";

export function describeDistance(
  km: number | undefined,
  format: (km: number) => string,
  t: { noGuess: string; spotOn: string; away: string },
) {
  if (km === undefined) return t.noGuess;
  if (km < 0.05) return t.spotOn;
  return formatText(t.away, { distance: format(km) });
}
