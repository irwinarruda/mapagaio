import { Minus, Plus, X } from "lucide-react";
import { type CSSProperties, useEffect, useEffectEvent, useRef } from "react";
import { Button } from "~/client/shared/components/ui/button";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useSize } from "~/client/shared/hooks/useSize";
import { useApp } from "~/client/shared/stores/app";
import { chooseMapView } from "~/modules/rooms/client/app/utils/mapView";
import { findMe } from "~/modules/rooms/client/app/utils/players";
import { MapMarker } from "~/modules/rooms/client/components/MapMarker";
import { MapPin, PlaceMark } from "~/modules/rooms/client/components/MapPin";
import { useMap, WorldMap } from "~/modules/rooms/client/components/WorldMap";
import type { RevealDTO, RoomDTO } from "~/modules/rooms/contracts/http/room";
import { RoomPhase } from "~/modules/rooms/domain/room-phase";

const MapMode = {
  Small: "small",
  Open: "open",
  Reveal: "reveal",
} as const;
type MapMode = ValueOf<typeof MapMode>;

export function MatchMap({ room }: { room: RoomDTO }) {
  const { match: t } = useDictionary();
  const guess = useApp((state) => state.guess);
  const placePin = useApp((state) => state.placePin);
  const catalogue = useApp((state) => state.catalogue);
  const isMapOpen = useApp((state) => state.isMapOpen);
  const closeMap = useApp((state) => state.closeMap);
  const frame = useRef<HTMLElement>(null);
  const size = useSize(frame);
  const mode = chooseMode(room.phase, isMapOpen);
  const me = findMe(room);
  const bounds = chooseMapView(
    room.options,
    catalogue,
    size.height > size.width,
  );
  const reveal = mode === MapMode.Reveal ? room.reveals.at(-1) : undefined;

  useEffect(() => {
    if (mode !== MapMode.Open) return;
    frame.current?.querySelector("canvas")?.focus({ preventScroll: true });
  }, [mode]);

  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-10 bg-scrim/60 transition-opacity duration-300",
          mode !== MapMode.Open && "opacity-0",
        )}
      />
      <button
        aria-hidden="true"
        className={cn(
          "absolute inset-0 z-10",
          mode === MapMode.Open
            ? "visible transition-[visibility] delay-400 duration-0"
            : "invisible",
        )}
        onClick={closeMap}
        tabIndex={-1}
        type="button"
      />
      <section
        aria-label={t.mapLabel}
        className={cn(
          "map-frame",
          room.phase === RoomPhase.Loading && "opacity-0",
        )}
        data-mode={mode}
        data-testid="match-map"
        inert={mode === MapMode.Small}
        ref={frame}
        style={toSmallFrame(size)}
      >
        <WorldMap
          bounds={bounds}
          className="size-full"
          label={t.mapLabel}
          onPick={(place) => {
            if (mode === MapMode.Open) void placePin(place);
          }}
        >
          {size.width > 0 && (
            <MapCamera
              bounds={bounds}
              isPlaceKnown={catalogue.length > 0}
              reveal={reveal}
              roundId={room.round?.id}
            />
          )}
          {guess && !reveal && (
            <MapMarker
              label={t.pin}
              onMove={guess.isConfirmed ? undefined : placePin}
              place={guess}
              zIndex={2}
            >
              <MapPin emoji={me?.emoji} isMine />
            </MapMarker>
          )}
          {reveal && <RevealMarkers reveal={reveal} room={room} />}
          {mode !== MapMode.Small && (
            <ZoomButtons
              className={mode === MapMode.Reveal ? "max-md:hidden" : ""}
            />
          )}
        </WorldMap>
        <span className="map-credit">{t.mapCredit}</span>
        {mode === MapMode.Open && (
          <Button
            className="map-corner absolute bg-surface shadow-md"
            onClick={closeMap}
            variant="secondary"
          >
            <X />
            {t.closeMap}
          </Button>
        )}
      </section>
    </>
  );
}

function chooseMode(phase: RoomPhase, isMapOpen: boolean): MapMode {
  if (phase === RoomPhase.Reveal) return MapMode.Reveal;
  return isMapOpen ? MapMode.Open : MapMode.Small;
}

function MapCamera({
  bounds,
  isPlaceKnown,
  reveal,
  roundId,
}: {
  bounds: [number, number, number, number];
  isPlaceKnown: boolean;
  reveal?: RevealDTO;
  roundId?: number;
}) {
  const handle = useMap();

  const goHome = useEffectEvent(() => {
    if (!handle) return;
    handle.library.drawLines(handle.map, []);
    handle.map.fitBounds(bounds, { animate: false });
  });

  const showReveal = useEffectEvent(() => {
    if (!handle || !reveal) return;
    const { map, library } = handle;
    const { place, results } = reveal;
    const guesses = results.flatMap(({ guess }) => (guess ? [guess] : []));
    library.drawLines(
      map,
      guesses.map((guess) => ({ from: guess, to: place })),
    );
    const view = new library.LngLatBounds(place, place);
    for (const { lat, lng } of guesses) {
      view.extend([library.nearestLng(lng, place.lng), lat]);
    }
    const isWide = map.getContainer().clientWidth >= 768;
    map.fitBounds(view, {
      padding: isWide
        ? { top: 120, right: 80, bottom: 80, left: 460 }
        : {
            top: 130,
            right: 40,
            bottom: map.getContainer().clientHeight * 0.48,
            left: 40,
          },
      maxZoom: guesses.length > 0 ? 13 : 5,
      duration: 1_400,
    });
  });

  useEffect(() => {
    if (handle && roundId !== undefined) goHome();
  }, [handle, roundId, isPlaceKnown]);

  const revealId = reveal?.roundId;
  useEffect(() => {
    if (handle && revealId !== undefined) showReveal();
  }, [handle, revealId]);

  return undefined;
}

function RevealMarkers({ reveal, room }: { reveal: RevealDTO; room: RoomDTO }) {
  const { match: t, reveal: words } = useDictionary();
  return (
    <>
      {reveal.results.map(({ playerId, guess }) => {
        const player = room.players.find(({ id }) => id === playerId);
        if (!guess || !player) return undefined;
        const isMine = playerId === room.meId;
        return (
          <MapMarker
            key={playerId}
            label={isMine ? t.pin : player.name}
            place={guess}
            zIndex={isMine ? 2 : 1}
          >
            <MapPin
              color={player.color}
              emoji={player.emoji}
              isMine={isMine}
              name={room.isSolo ? undefined : player.name}
            />
          </MapMarker>
        );
      })}
      <MapMarker
        anchor="center"
        label={words.place}
        place={reveal.place}
        zIndex={3}
      >
        <PlaceMark />
      </MapMarker>
    </>
  );
}

function ZoomButtons({ className }: { className: string }) {
  const { match: t } = useDictionary();
  const handle = useMap();
  return (
    <div
      className={cn(
        "map-zoom absolute flex flex-col overflow-hidden rounded-lg bg-surface shadow-md",
        className,
      )}
    >
      <Button
        aria-label={t.zoomIn}
        className="size-11! rounded-none"
        onClick={() => handle?.map.zoomIn()}
        size="icon"
        variant="ghost"
      >
        <Plus />
      </Button>
      <Button
        aria-label={t.zoomOut}
        className="size-11! rounded-none"
        onClick={() => handle?.map.zoomOut()}
        size="icon"
        variant="ghost"
      >
        <Minus />
      </Button>
    </div>
  );
}

const small = {
  phone: { width: 148, height: 112 },
  wide: { width: 320, height: 196 },
};

function toSmallFrame({
  width,
  height,
}: {
  width: number;
  height: number;
}): CSSProperties {
  if (!width || !height) return { visibility: "hidden" };
  const target = width >= 768 ? small.wide : small.phone;
  const scale = target.width / width;
  const clip = Math.max(0, (height - target.height / scale) / 2);
  return {
    "--small-scale": scale,
    "--small-clip": `${clip}px`,
    "--small-drop": `${clip * scale}px`,
  } as CSSProperties;
}
