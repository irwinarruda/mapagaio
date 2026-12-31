import { Globe, KeyRound, Lock, MessageCircle } from "lucide-react";
import { ToggleGroup } from "~/client/shared/components/ToggleGroup";
import { Input } from "~/client/shared/components/ui/input";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import {
  MaxPasswordLength,
  PlayerLimits,
} from "~/modules/rooms/domain/room-settings";
import { Field, NumberSelect, SwitchRow } from "./Fields";

const Visibility = { Private: "private", Public: "public" } as const;

export function RoomSettingsFields({
  settings,
}: {
  settings: RoomDTO["settings"];
}) {
  const { settings: t } = useDictionary();
  const setSettings = useApp((state) => state.setSettings);
  const { isPublic, maxPlayers, hasChat, password = "" } = settings;

  function savePassword(typed: string) {
    const next = typed.trim();
    if (next !== password) void setSettings({ password: next });
  }

  return (
    <div className="flex flex-col gap-5 border-line border-t pt-5">
      <h2 className="text-title">{t.title}</h2>
      <Field label={t.visibility}>
        <ToggleGroup
          label={t.visibility}
          onToggle={(visibility) =>
            void setSettings({ isPublic: visibility === Visibility.Public })
          }
          options={[
            {
              value: Visibility.Private,
              label: t.private,
              icon: <Lock className="size-4" />,
            },
            {
              value: Visibility.Public,
              label: t.public,
              icon: <Globe className="size-4" />,
            },
          ]}
          values={[isPublic ? Visibility.Public : Visibility.Private]}
        />
        <p aria-live="polite" className="text-fg-muted text-sm">
          {isPublic ? t.publicHint : t.privateHint}
        </p>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t.maxPlayers}>
          <NumberSelect
            format={String}
            label={t.maxPlayers}
            onChoose={(chosen) => void setSettings({ maxPlayers: chosen })}
            value={maxPlayers}
            values={PlayerLimits}
          />
        </Field>
        <Field label={t.password}>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-3.5 left-3 size-4 text-fg-muted" />
            <Input
              aria-label={t.password}
              autoCapitalize="none"
              autoComplete="off"
              className="h-11! pl-9"
              defaultValue={password}
              key={password}
              maxLength={MaxPasswordLength}
              onBlur={(event) => savePassword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              placeholder={t.noPassword}
              spellCheck={false}
            />
          </div>
        </Field>
      </div>
      <SwitchRow
        hint={t.chatHint}
        icon={<MessageCircle className="size-5 text-primary-fg" />}
        isOn={hasChat}
        label={t.chat}
        onSwitch={(isOn) => void setSettings({ hasChat: isOn })}
      />
    </div>
  );
}
