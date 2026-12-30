import { Locale } from "~/shared/domain/prefs";
import { PrefsDTO } from "./prefs";

export const DEFAULT_PREFS = PrefsDTO.parse({
  locale: "pt-BR",
  theme: "system",
});
export const PREFS_COOKIE_NAME = "mapagaio-prefs";

function readCookie(header: string, name: string) {
  const cookies = header.split(";").map((cookie) => cookie.trim());
  const found = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return found && decodeURIComponent(found.slice(name.length + 1));
}

export function resolvePrefs(
  cookieHeader: string,
  acceptedLanguages = "",
): PrefsDTO {
  const detected: PrefsDTO = {
    ...DEFAULT_PREFS,
    locale: detectLocale(acceptedLanguages),
  };
  try {
    const rawPrefs = readCookie(cookieHeader, PREFS_COOKIE_NAME);
    if (!rawPrefs) return detected;
    const parsed = PrefsDTO.safeParse(JSON.parse(rawPrefs));
    return parsed.success ? parsed.data : detected;
  } catch {
    return detected;
  }
}

function detectLocale(acceptedLanguages: string): Locale {
  const [first = ""] = acceptedLanguages.split(",");
  if (!first.trim()) return DEFAULT_PREFS.locale;
  const isPortuguese = first.trim().toLowerCase().startsWith("pt");
  return isPortuguese ? Locale.Portuguese : Locale.English;
}
