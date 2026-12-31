import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { MapMarker } from "~/modules/rooms/client/components/MapMarker";
import { MapPin } from "~/modules/rooms/client/components/MapPin";
import { WorldMap } from "~/modules/rooms/client/components/WorldMap";

const Pins = [
  { lat: -22.95, lng: -43.2, emoji: "🦜", color: 0 },
  { lat: -13.5, lng: -71.97, emoji: "🐸", color: 1 },
  { lat: 4.6, lng: -74.1, emoji: "☕", color: 2 },
  { lat: -34.6, lng: -58.4, emoji: "⚽", color: 3 },
  { lat: -3.1, lng: -60, emoji: "🐊", isMine: true },
  { lat: -33.4, lng: -70.6, emoji: "🍉", color: 2 },
];

export function HomeMap() {
  const { home: t } = useDictionary();

  return (
    <div className="absolute inset-x-0 top-0 h-64 lg:relative lg:h-auto">
      <WorldMap
        bounds={[-92, -44, -26, 14]}
        className="h-full"
        isStill
        label={t.mapLabel}
      >
        {Pins.map(({ lat, lng, ...pin }) => (
          <MapMarker key={pin.emoji} label={pin.emoji} place={{ lat, lng }}>
            <MapPin {...pin} />
          </MapMarker>
        ))}
      </WorldMap>
      <div className="absolute inset-0 bg-linear-to-t from-page via-55% via-page/20 to-80% to-page lg:hidden" />
    </div>
  );
}
