import type { PrefsDTO } from "~/shared/contracts/http/prefs";
import { PrefsCookieName } from "~/shared/contracts/http/prefs-cookie";
import { Theme } from "~/shared/domain/prefs";
import type { IPrefsGateway } from "./IPrefsGateway";

const PrefsCookieMaxAgeSeconds = 31536000;

export class CookiePrefsGateway implements IPrefsGateway {
  persistPrefs(prefs: PrefsDTO): void {
    if (typeof document === "undefined") return;
    document.documentElement.lang = prefs.locale;
    if (prefs.theme === Theme.System) {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = prefs.theme;
    }
    const value = encodeURIComponent(JSON.stringify(prefs));
    // biome-ignore lint/suspicious/noDocumentCookie: the server reads the preferences before the first paint
    document.cookie = `${PrefsCookieName}=${value};path=/;max-age=${PrefsCookieMaxAgeSeconds};SameSite=Lax`;
  }
}
