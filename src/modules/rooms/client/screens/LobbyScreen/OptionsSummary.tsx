import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { toFlag, useFormats } from "~/client/shared/hooks/useFormats";
import { formatText } from "~/client/shared/utils/formatText";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";
import {
  type Location,
  Scope,
  VideoControl,
} from "~/modules/rooms/domain/match-options";

export function OptionsSummary({
  room,
  hostName,
}: {
  room: RoomDTO;
  hostName: string;
}) {
  const { options: t, settings: words } = useDictionary();
  const { options, settings } = room;
  const format = useFormats();
  const location = useLocationName(options.location);
  const controls = {
    [VideoControl.Skip]: t.skip,
    [VideoControl.Speed]: t.changeSpeed,
  };
  const hasBonus = options.hasSpeedBonus && options.seconds > 0;
  const rows = [
    [t.location, location],
    [t.rounds, String(options.rounds)],
    [t.seconds, format.seconds(options.seconds)],
    [t.movement, options.movements.map((each) => t[each]).join(", ")],
    [t.light, options.lights.map((each) => t[each]).join(", ")],
    [
      t.controls,
      options.controls.map((each) => controls[each]).join(", ") || t.hardcore,
    ],
    [t.speed, hasBonus ? t.on : t.off],
    [words.visibility, settings.isPublic ? words.public : words.private],
    [words.password, settings.hasPassword ? words.hasPassword : words.none],
    [words.maxPlayers, String(settings.maxPlayers)],
    [words.chat, settings.hasChat ? t.on : t.off],
  ];

  return (
    <div className="flex flex-col gap-3 p-4 sm:p-6 lg:flex-1 lg:overflow-y-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-title">{t.title}</h2>
        <p className="text-fg-muted text-sm">
          {formatText(t.readOnly, { name: hostName })}
        </p>
      </div>
      <dl className="flex flex-col">
        {rows.map(([label, value]) => (
          <div
            className="flex min-h-12 items-center justify-between gap-4 border-line-subtle border-b py-2 last:border-0"
            key={label}
          >
            <dt className="text-fg-muted text-sm">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function useLocationName(location: Location) {
  const { options: t, continents } = useDictionary();
  const format = useFormats();

  if (location.scope === Scope.Continent) return continents[location.continent];
  if (location.scope === Scope.Country) {
    return `${toFlag(location.country)} ${format.country(location.country)}`;
  }

  return t.world;
}
