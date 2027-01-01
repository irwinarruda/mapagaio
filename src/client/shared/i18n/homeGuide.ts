import { Locale } from "~/shared/domain/prefs";
import en from "./home-guide.en.json";
import ptBR from "./home-guide.pt-BR.json";

const HomeGuides: Record<Locale, typeof en> = {
  [Locale.English]: en,
  [Locale.Portuguese]: ptBR,
};

export function getHomeGuide(locale: Locale) {
  return HomeGuides[locale];
}
