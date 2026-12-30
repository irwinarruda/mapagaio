import {
  Car,
  Flame,
  Footprints,
  Gauge,
  History,
  Moon,
  Plane,
  Sun,
  Zap,
} from "lucide-react";
import { ToggleGroup } from "~/client/shared/components/ToggleGroup";
import { cn } from "~/client/shared/components/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/client/shared/components/ui/select";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { toFlag, useFormats } from "~/client/shared/hooks/useFormats";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import { useApp } from "~/client/shared/stores/app";
import { formatText } from "~/client/shared/utils/formatText";
import {
  countVideos,
  hasTooFewVideos,
  listContinents,
  listCountries,
  sumVideos,
} from "~/modules/rooms/client/app/utils/locations";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import {
  type Location,
  roundCounts,
  roundSeconds,
  Scope,
  VideoControl,
} from "~/modules/rooms/domain/match-options";
import type { CatalogueGroupDTO } from "~/modules/videos/contracts/http/catalogue";
import { Light, Movement } from "~/modules/videos/domain/video-kind";
import { Field, NumberSelect, SwitchRow } from "./Fields";
import { PlayingAs } from "./PlayingAs";
import { RoomSettingsFields } from "./RoomSettingsFields";

export function OptionsPanel({
  room,
  catalogue,
}: {
  room: RoomDTO;
  catalogue: readonly CatalogueGroupDTO[];
}) {
  const { options, settings, isSolo } = room;
  const { options: t, lobby } = useDictionary();
  const { seconds: formatSeconds } = useFormats();
  const setOptions = useApp((state) => state.setOptions);
  const available = countVideos(catalogue, options);
  const isHardcore = options.controls.length === 0;
  const Title = isSolo ? "h1" : "h2";
  const isShort = hasTooFewVideos(catalogue, options);

  return (
    <div className="flex flex-col gap-5 p-4 max-lg:pb-12 sm:p-6 lg:flex-1 lg:overflow-y-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <Title className="text-title">
          {isSolo ? lobby.soloTitle : t.title}
        </Title>
        {isSolo && <PlayingAs room={room} />}
      </div>

      <Field label={t.location}>
        <LocationSelect
          catalogue={catalogue}
          location={options.location}
          onChoose={(location) => void setOptions({ location })}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label={t.rounds}>
          <NumberSelect
            format={String}
            label={t.rounds}
            onChoose={(rounds) => void setOptions({ rounds })}
            value={options.rounds}
            values={roundCounts}
          />
        </Field>
        <Field label={t.seconds}>
          <NumberSelect
            format={formatSeconds}
            label={t.seconds}
            onChoose={(seconds) => void setOptions({ seconds })}
            value={options.seconds}
            values={roundSeconds}
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-[3fr_2fr] sm:gap-4">
        <Field label={t.movement}>
          <ToggleGroup
            label={t.movement}
            onToggle={(movement) =>
              void setOptions({
                movements: toggleKind(options.movements, movement),
              })
            }
            options={[
              {
                value: Movement.Walking,
                label: t.walking,
                icon: <Footprints className="size-4" />,
              },
              {
                value: Movement.Driving,
                label: t.driving,
                icon: <Car className="size-4" />,
              },
              {
                value: Movement.Drone,
                label: t.drone,
                icon: <Plane className="size-4" />,
              },
            ]}
            values={options.movements}
          />
        </Field>
        <Field label={t.light}>
          <ToggleGroup
            label={t.light}
            onToggle={(light) =>
              void setOptions({ lights: toggleKind(options.lights, light) })
            }
            options={[
              {
                value: Light.Day,
                label: t.day,
                icon: <Sun className="size-4" />,
              },
              {
                value: Light.Night,
                label: t.night,
                icon: <Moon className="size-4" />,
              },
            ]}
            values={options.lights}
          />
        </Field>
      </div>

      <Field label={t.controls}>
        <ToggleGroup
          label={t.controls}
          onToggle={(control) =>
            void setOptions({ controls: toggle(options.controls, control) })
          }
          options={[
            {
              value: VideoControl.Skip,
              label: t.skip,
              icon: <History className="size-4" />,
            },
            {
              value: VideoControl.Speed,
              label: t.changeSpeed,
              icon: <Gauge className="size-4" />,
            },
          ]}
          values={options.controls}
        />
        <p
          aria-live="polite"
          className="flex items-center gap-1.5 text-fg-muted text-sm"
        >
          {isHardcore && <Flame className="size-4 text-warning" />}
          {isHardcore ? t.hardcoreHint : t.controlsHint}
        </p>
      </Field>

      <SwitchRow
        hint={t.speedHint}
        icon={<Zap className="size-5 text-warning" />}
        isDisabled={options.seconds === 0}
        isOn={options.hasSpeedBonus && options.seconds > 0}
        label={t.speed}
        onSwitch={(hasSpeedBonus) => void setOptions({ hasSpeedBonus })}
      />

      {catalogue.length > 0 && (
        <p
          className={cn("text-sm", isShort ? "text-danger" : "text-fg-muted")}
          role="status"
        >
          {formatText(isShort ? t.tooFew : t.available, { count: available })}
        </p>
      )}

      {!isSolo && <RoomSettingsFields settings={settings} />}
    </div>
  );
}

function LocationSelect({
  location,
  catalogue,
  onChoose,
}: {
  location: Location;
  catalogue: readonly CatalogueGroupDTO[];
  onChoose: (location: Location) => void;
}) {
  const { options: t, continents } = useDictionary();
  const { locale } = usePrefs();
  const { country: countryName } = useFormats();
  const continentItems = listContinents(catalogue).map((item) => ({
    ...item,
    label: continents[item.continent],
  }));
  const countryItems = listCountries(catalogue)
    .map((item) => ({ ...item, name: countryName(item.country) }))
    .sort((one, other) => one.name.localeCompare(other.name, locale))
    .map((item) => ({
      ...item,
      label: `${toFlag(item.country)} ${item.name}`,
    }));
  const world = {
    location: { scope: Scope.World } satisfies Location,
    label: t.world,
    count: sumVideos(catalogue),
  };
  const items = [world, ...continentItems, ...countryItems];

  return (
    <Select
      items={items.map((item) => ({
        value: toKey(item.location),
        label: item.label,
      }))}
      onValueChange={(key) => {
        const item = items.find((each) => toKey(each.location) === key);
        if (item) onChoose(item.location);
      }}
      value={toKey(location)}
    >
      <SelectTrigger
        aria-label={t.location}
        className="h-12! w-full font-medium text-base"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <LocationItem {...world} />
        <SelectGroup>
          <SelectLabel>{t.continents}</SelectLabel>
          {continentItems.map((item) => (
            <LocationItem key={item.label} {...item} />
          ))}
        </SelectGroup>
        {countryItems.length > 0 && (
          <SelectGroup>
            <SelectLabel>{t.countries}</SelectLabel>
            {countryItems.map((item) => (
              <LocationItem key={item.label} {...item} />
            ))}
          </SelectGroup>
        )}
      </SelectContent>
    </Select>
  );
}

function LocationItem({
  location,
  label,
  count,
}: {
  location: Location;
  label: string;
  count: number;
}) {
  return (
    <SelectItem value={toKey(location)}>
      <span className="flex-1">{label}</span>
      {count > 0 && (
        <span className="font-mono text-fg-muted text-xs">{count}</span>
      )}
    </SelectItem>
  );
}

function toKey(location: Location) {
  if (location.scope === Scope.Continent) return location.continent;
  if (location.scope === Scope.Country) return location.country;
  return location.scope;
}

function toggle<Value>(values: readonly Value[], value: Value) {
  return values.includes(value)
    ? values.filter((each) => each !== value)
    : [...values, value];
}

function toggleKind<Value>(values: readonly Value[], value: Value) {
  const next = toggle(values, value);
  return next.length > 0 ? next : [...values];
}
