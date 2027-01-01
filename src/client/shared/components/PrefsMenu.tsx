import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "~/client/shared/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/client/shared/components/ui/popover";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { useApp } from "~/client/shared/stores/app";
import { revealFrom } from "~/client/shared/utils/revealFrom";
import { Locale, Theme } from "~/shared/domain/prefs";
import { ToggleGroup } from "./ToggleGroup";

export function PrefsMenu() {
  const { prefs: t } = useDictionary();
  const prefs = usePrefs();
  const chooseLocale = useApp((state) => state.chooseLocale);
  const chooseTheme = useApp((state) => state.chooseTheme);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button aria-label={t.menu} className="font-mono" variant="ghost">
            <Languages />
            {prefs.locale === Locale.Portuguese ? "PT" : "EN"}
            <Sun className="theme-light-only" />
            <Moon className="theme-dark-only" />
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80 gap-4 p-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-fg-muted text-xs">{t.language}</span>
          <ToggleGroup
            label={t.language}
            onToggle={chooseLocale}
            options={[
              { value: Locale.Portuguese, label: "Português" },
              { value: Locale.English, label: "English" },
            ]}
            values={[prefs.locale]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-fg-muted text-xs">{t.theme}</span>
          <ToggleGroup
            label={t.theme}
            onToggle={(theme, button) => {
              if (theme === prefs.theme) return;
              revealFrom(button, () => chooseTheme(theme));
            }}
            options={[
              {
                value: Theme.System,
                label: t.system,
                icon: <Monitor className="size-4" />,
              },
              {
                value: Theme.Light,
                label: t.light,
                icon: <Sun className="size-4" />,
              },
              {
                value: Theme.Dark,
                label: t.dark,
                icon: <Moon className="size-4" />,
              },
            ]}
            values={[prefs.theme]}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
