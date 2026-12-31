import type { PrefsDTO } from "~/shared/contracts/http/prefs";
import { Locale } from "~/shared/domain/prefs";
import en from "./en.json";
import ptBR from "./pt-BR.json";

export type Dictionary = typeof en;

const Dictionaries: Record<Locale, Dictionary> = {
  [Locale.English]: en,
  [Locale.Portuguese]: ptBR,
};

export function getDictionary(locale: Locale = Locale.Portuguese): Dictionary {
  return Dictionaries[locale];
}

export function getRouteDictionary(match: { context: unknown }): Dictionary {
  return getDictionary((match.context as Partial<PrefsDTO>).locale);
}
