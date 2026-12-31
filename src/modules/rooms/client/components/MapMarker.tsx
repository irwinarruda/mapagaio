import type { Marker } from "maplibre-gl";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { createPortal } from "react-dom";
import type { Coordinates } from "~/modules/rooms/domain/coordinates";
import { useMap } from "./WorldMap";

export function MapMarker({
  label,
  place,
  isCentered = false,
  zIndex = 0,
  onMove,
  children,
}: {
  label: string;
  place: Coordinates;
  isCentered?: boolean;
  zIndex?: number;
  onMove?: (place: Coordinates) => void;
  children: ReactNode;
}) {
  const handle = useMap();
  const [marker, setMarker] = useState<Marker>();
  const { lat, lng } = place;
  const isDraggable = Boolean(onMove);
  const move = useEffectEvent((next: Coordinates) => {
    if (onMove) onMove(next);
  });
  const readPlace = useEffectEvent(() => place);

  useEffect(() => {
    if (!handle) return;
    const next = new handle.library.Marker({
      anchor: isCentered ? "center" : "bottom",
      element: document.createElement("div"),
    })
      .setLngLat(readPlace())
      .addTo(handle.map);
    next.on("dragend", () => {
      const dropped = next.getLngLat().wrap();
      move({ lat: dropped.lat, lng: dropped.lng });
    });
    setMarker(next);
    return () => {
      next.remove();
    };
  }, [handle, isCentered]);

  useEffect(() => {
    if (!marker) return;
    const element = marker.getElement();
    element.setAttribute("aria-label", label);
    element.setAttribute("role", "img");
  }, [marker, label]);

  useEffect(() => {
    marker?.setLngLat([lng, lat]);
  }, [marker, lat, lng]);

  useEffect(() => {
    marker?.setDraggable(isDraggable);
  }, [marker, isDraggable]);

  useEffect(() => {
    if (marker) marker.getElement().style.zIndex = String(zIndex);
  }, [marker, zIndex]);

  return marker ? createPortal(children, marker.getElement()) : undefined;
}
