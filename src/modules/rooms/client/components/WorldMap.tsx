import type { LngLatBoundsLike, Map as MapLibreMap } from "maplibre-gl";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { cn } from "~/client/shared/components/ui/lib/utils";
import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import type { Coordinates } from "~/modules/rooms/domain/coordinates";
import type * as MapLibrary from "./MapLibrary";

export type MapHandle = {
  map: MapLibreMap;
  library: typeof MapLibrary;
};

const MapContext = createContext<MapHandle | undefined>(undefined);

export function useMap() {
  return useContext(MapContext);
}

export function WorldMap({
  bounds,
  label,
  className,
  isStill = false,
  onPick,
  children,
}: {
  bounds: LngLatBoundsLike;
  label: string;
  className?: string;
  isStill?: boolean;
  onPick?: (place: Coordinates) => void;
  children?: ReactNode;
}) {
  const { locale } = usePrefs();
  const container = useRef<HTMLDivElement>(null);
  const [handle, setHandle] = useState<MapHandle>();
  const [isBroken, setIsBroken] = useState(false);
  const pick = useEffectEvent((place: Coordinates) => {
    if (onPick) onPick(place);
  });
  const readStart = useEffectEvent(() => ({ bounds, isStill, label }));

  useEffect(() => {
    let map: MapLibreMap | undefined;
    let isGone = false;
    async function build() {
      const library = await import("./MapLibrary");
      if (isGone || !container.current) return;
      map = library.createMap({
        container: container.current,
        ...readStart(),
      });
      map.on("click", ({ lngLat }) => {
        const { lat, lng } = lngLat.wrap();
        pick({ lat, lng });
      });
      map.getCanvas().addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        const center = map?.getCenter().wrap();
        if (center) pick({ lat: center.lat, lng: center.lng });
      });
      setHandle({ map, library });
    }
    build().catch(() => setIsBroken(true));
    return () => {
      isGone = true;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (handle) handle.library.translateLabels(handle.map, locale);
  }, [handle, locale]);

  return (
    <div
      className={cn("group/map relative overflow-hidden", className)}
      {...(isStill && !isBroken && { "aria-label": label, role: "group" })}
    >
      <div className="size-full" ref={container} />
      {!isStill && <Crosshair />}
      {isBroken && (
        <div className="absolute inset-0 bg-raised">
          <MapNotice />
        </div>
      )}
      <MapContext value={handle}>{handle && children}</MapContext>
    </div>
  );
}

function MapNotice() {
  const { match: t } = useDictionary();

  return (
    <p
      className="absolute inset-0 grid place-items-center text-balance p-8 text-center text-fg-muted"
      role="alert"
    >
      {t.mapFailed}
    </p>
  );
}

function Crosshair() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-1/2 hidden size-10 -translate-1/2 group-has-[canvas:focus-visible]/map:block"
    >
      <span className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-pin-mine" />
      <span className="absolute top-1/2 left-0 h-0.5 w-full -translate-y-1/2 bg-pin-mine" />
    </div>
  );
}
