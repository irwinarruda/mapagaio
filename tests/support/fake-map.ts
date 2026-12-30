import type { Coordinates } from "~/modules/rooms/domain/coordinates";

type Listener = (event: { lngLat: { wrap: () => Coordinates } }) => void;

/** Tells the map that a place was clicked, as WebGL would work out by itself. */
export function clickMap({ lat, lng }: Coordinates) {
  const canvas = document.querySelector("canvas");
  if (!canvas) throw new Error("No map is on the screen.");
  canvas.dispatchEvent(new CustomEvent("pick", { detail: { lat, lng } }));
}

function createMap({ container }: { container: HTMLElement }) {
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  container.append(canvas);
  return {
    on(_event: string, listener: Listener) {
      canvas.addEventListener("pick", (event) => {
        const place = (event as CustomEvent<Coordinates>).detail;
        listener({ lngLat: { wrap: () => place } });
      });
    },
    getCanvas: () => canvas,
    getContainer: () => container,
    getCenter: () => ({ wrap: () => ({ lat: 0, lng: 0 }) }),
    fitBounds: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    remove: () => canvas.remove(),
  };
}

class Marker {
  private readonly element: HTMLElement;
  private place = { lat: 0, lng: 0 };

  constructor({ element }: { element: HTMLElement }) {
    this.element = element;
  }

  setLngLat(place: Coordinates | [number, number]) {
    this.place = Array.isArray(place)
      ? { lng: place[0], lat: place[1] }
      : place;
    this.element.dataset.place = `${this.place.lat}, ${this.place.lng}`;
    return this;
  }

  addTo(map: ReturnType<typeof createMap>) {
    map.getContainer().append(this.element);
    return this;
  }

  getElement() {
    return this.element;
  }

  on() {}

  setDraggable() {}

  remove() {
    this.element.remove();
  }
}

class LngLatBounds {
  extend() {
    return this;
  }

  isEmpty() {
    return false;
  }
}

export const fakeMapLibrary = {
  createMap,
  Marker,
  LngLatBounds,
  drawLines: vi.fn(),
  translateLabels: vi.fn(),
  nearestLng: (lng: number) => lng,
};
