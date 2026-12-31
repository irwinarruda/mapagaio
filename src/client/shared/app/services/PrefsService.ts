import { container } from "~/client/shared/container";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import type { PrefsDTO } from "~/shared/contracts/http/prefs";
import { DefaultPrefs } from "~/shared/contracts/http/prefs-cookie";
import type { Locale, Theme } from "~/shared/domain/prefs";

export type PrefsService = {
  prefs: PrefsDTO;
  isPrefsHydrated: boolean;
  hydratePrefs(prefs: PrefsDTO): void;
  chooseTheme(theme: Theme): void;
  chooseLocale(locale: Locale): void;
};

export const createPrefsService: ServiceCreator<PrefsService> = (set, get) => ({
  prefs: DefaultPrefs,
  isPrefsHydrated: false,
  hydratePrefs(prefs) {
    const { isPrefsHydrated } = get();
    if (isPrefsHydrated) return;
    set({ prefs, isPrefsHydrated: true });
  },
  chooseTheme(theme) {
    _savePrefs(set, get, { theme });
  },
  chooseLocale(locale) {
    _savePrefs(set, get, { locale });
  },
});

function _savePrefs(
  set: SetOwn<PrefsService>,
  get: () => AppServices,
  change: Partial<PrefsDTO>,
) {
  const { prefs: current } = get();
  const prefs = { ...current, ...change };
  const prefsGateway = container.get("IPrefsGateway");
  prefsGateway.persistPrefs(prefs);
  set({ prefs });
}
