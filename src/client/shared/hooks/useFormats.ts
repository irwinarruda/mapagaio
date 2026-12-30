import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { formatText } from "~/client/shared/utils/formatText";

export function useFormats() {
  const { locale } = usePrefs();
  const { points: words, options } = useDictionary();
  const number = new Intl.NumberFormat(locale);
  const countries = new Intl.DisplayNames([locale], { type: "region" });
  return {
    points: (points: number) => number.format(points),
    percent: (share: number) =>
      new Intl.NumberFormat(locale, { style: "percent" }).format(share),
    pointsInWords: (points: number) =>
      formatText(points === 1 ? words.one : words.other, {
        count: number.format(points),
      }),
    country: (code: string) => countries.of(code) ?? code,
    seconds(seconds: number) {
      if (seconds === 0) return options.unlimited;
      if (seconds < 60) return `${seconds} s`;
      const rest = seconds % 60;
      const minutes = `${Math.floor(seconds / 60)} min`;
      return rest ? `${minutes} ${rest} s` : minutes;
    },
    distance(km: number) {
      const isNear = km < 1;
      return new Intl.NumberFormat(locale, {
        style: "unit",
        unit: isNear ? "meter" : "kilometer",
        maximumFractionDigits: km >= 10 || isNear ? 0 : 1,
      }).format(isNear ? km * 1000 : km);
    },
  };
}

export function toFlag(country: string) {
  return String.fromCodePoint(
    ...[...country].map((letter) => 0x1f1a5 + letter.charCodeAt(0)),
  );
}
