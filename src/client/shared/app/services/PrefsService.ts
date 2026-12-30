import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";
import type { PrefsDTO } from "~/shared/contracts/http/prefs";
import { DEFAULT_PREFS } from "~/shared/contracts/http/prefs-cookie";
import type { Locale, Theme } from "~/shared/domain/prefs";

export interface PrefsService {
  prefs: PrefsDTO;
  isPrefsHydrated: boolean;
  hydratePrefs: (prefs: PrefsDTO) => void;
  chooseTheme: (theme: Theme) => void;
  chooseLocale: (locale: Locale) => void;
}

export const createPrefsService: ServiceCreator<PrefsService> = (set, get) => {
  function savePrefs(change: Partial<PrefsDTO>) {
    const prefs = { ...get().prefs, ...change };
    container.get("IPrefsGateway").persistPrefs(prefs);
    set({ prefs });
  }
  return {
    prefs: DEFAULT_PREFS,
    isPrefsHydrated: false,
    hydratePrefs(prefs) {
      const { isPrefsHydrated } = get();
      if (isPrefsHydrated) return;
      set({ prefs, isPrefsHydrated: true });
    },
    chooseTheme(theme) {
      savePrefs({ theme });
    },
    chooseLocale(locale) {
      savePrefs({ locale });
    },
  };
};
