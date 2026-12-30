import { useEffect, useEffectEvent } from "react";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { MapMarker } from "~/modules/rooms/client/components/MapMarker";
import { PlaceMark } from "~/modules/rooms/client/components/MapPin";
import { useMap, WorldMap } from "~/modules/rooms/client/components/WorldMap";
import type { RoomDTO } from "~/modules/rooms/contracts/http/room";

export function FinalMap({ room }: { room: RoomDTO }) {
  const { final: t } = useDictionary();
  return (
    <WorldMap
      bounds={[-150, -50, 165, 70]}
      className="h-64"
      isStill
      label={t.rounds}
    >
      <FramePlaces room={room} />
      {room.reveals.map(({ roundId, place }, index) => (
        <MapMarker
          anchor="center"
          key={roundId}
          label={String(index + 1)}
          place={place}
        >
          <PlaceMark label={String(index + 1)} />
        </MapMarker>
      ))}
    </WorldMap>
  );
}

function FramePlaces({ room }: { room: RoomDTO }) {
  const handle = useMap();
  const frame = useEffectEvent(() => {
    if (!handle) return;
    const view = new handle.library.LngLatBounds();
    for (const { place } of room.reveals) view.extend([place.lng, place.lat]);
    if (view.isEmpty()) return;
    handle.map.fitBounds(view, { padding: 40, maxZoom: 6, animate: false });
  });
  useEffect(() => {
    if (handle) frame();
  }, [handle]);
  return undefined;
}
