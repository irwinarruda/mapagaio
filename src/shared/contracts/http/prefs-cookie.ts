import { HomePaths, Locale } from "~/shared/domain/prefs";
import { PrefsDTO } from "./prefs";

export const DefaultPrefs = PrefsDTO.parse({
  locale: "pt-BR",
  theme: "system",
});
export const PrefsCookieName = "mapagaio-prefs";

function readCookie(header: string, name: string) {
  const cookies = header.split(";").map((cookie) => cookie.trim());
  const found = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return found && decodeURIComponent(found.slice(name.length + 1));
}

export function resolvePrefs(
  cookieHeader: string,
  acceptedLanguages = "",
  path = "",
): PrefsDTO {
  const detected: PrefsDTO = {
    ...DefaultPrefs,
    locale: detectLocale(acceptedLanguages, path),
  };
  try {
    const rawPrefs = readCookie(cookieHeader, PrefsCookieName);
    if (!rawPrefs) return detected;
    const parsed = PrefsDTO.safeParse(JSON.parse(rawPrefs));
    return parsed.success ? parsed.data : detected;
  } catch {
    return detected;
  }
}

function detectLocale(acceptedLanguages: string, path: string): Locale {
  if (path === HomePaths[Locale.English]) return Locale.English;
  const [first = ""] = acceptedLanguages.split(",");
  if (!first.trim()) return DefaultPrefs.locale;
  const isPortuguese = first.trim().toLowerCase().startsWith("pt");
  return isPortuguese ? Locale.Portuguese : Locale.English;
}
