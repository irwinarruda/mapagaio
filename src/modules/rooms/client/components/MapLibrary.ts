import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection } from "geojson";
import {
  AttributionControl,
  type ExpressionSpecification,
  type GeoJSONSource,
  LngLatBounds,
  type LngLatBoundsLike,
  Map as MapLibreMap,
  Marker,
} from "maplibre-gl";
import type { Coordinates } from "~/modules/rooms/domain/coordinates";
import { Locale } from "~/shared/domain/prefs";

export { LngLatBounds, Marker };

const LinesId = "guess-lines";
const WheelZoomRate = 1 / 300;
const TrackpadZoomRate = 1 / 65;

export function createMap({
  container,
  bounds,
  isStill,
  label,
}: {
  container: HTMLElement;
  bounds: LngLatBoundsLike;
  isStill: boolean;
  label: string;
}) {
  const map = new MapLibreMap({
    container,
    style: "/map/style.json",
    bounds,
    interactive: !isStill,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    maxZoom: 18,
    fadeDuration: 100,
    locale: { "Map.Title": label },
  });
  map.addControl(new AttributionControl({ compact: false }), "bottom-left");
  if (!isStill) {
    map.scrollZoom.setWheelZoomRate(WheelZoomRate);
    map.scrollZoom.setZoomRate(TrackpadZoomRate);
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
  }
  return map;
}

export function translateLabels(map: MapLibreMap, locale: Locale) {
  const language = locale === Locale.Portuguese ? "pt" : "en";
  const name: ExpressionSpecification = [
    "coalesce",
    ["get", `name:${language}`],
    ["get", "name:latin"],
    ["get", "name"],
  ];
  whenStyled(map, () => {
    for (const layer of map.getStyle().layers) {
      if (layer.type !== "symbol") continue;
      const field = JSON.stringify(layer.layout?.["text-field"] ?? "");
      if (field.includes("name")) {
        map.setLayoutProperty(layer.id, "text-field", name);
      }
    }
  });
}

export function drawLines(
  map: MapLibreMap,
  lines: readonly { from: Coordinates; to: Coordinates }[],
) {
  const data: FeatureCollection = {
    type: "FeatureCollection",
    features: lines.map(({ from, to }) => ({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [nearestLng(from.lng, to.lng), from.lat],
          [to.lng, to.lat],
        ],
      },
    })),
  };
  whenStyled(map, () => {
    const source = map.getSource<GeoJSONSource>(LinesId);
    if (source) {
      source.setData(data);
      return;
    }
    map.addSource(LinesId, { type: "geojson", data });
    map.addLayer({
      id: LinesId,
      type: "line",
      source: LinesId,
      layout: { "line-cap": "round" },
      paint: {
        "line-color": "black",
        "line-opacity": 0.75,
        "line-width": 2.5,
        "line-dasharray": [0.1, 2],
      },
    });
  });
}

export function nearestLng(lng: number, other: number) {
  if (lng - other > 180) return lng - 360;
  if (other - lng > 180) return lng + 360;
  return lng;
}

function whenStyled(map: MapLibreMap, run: () => void) {
  if (map.isStyleLoaded() || map.getLayer("water")) run();
  else void map.once("style.load", run);
}
