import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { bootstrapAppContainer } from "~/client/shared/container/app";
import { fakeMapLibrary } from "./fake-map";
import { resetApp } from "./open-app";

vi.mock("~/modules/rooms/client/components/MapLibrary", () => fakeMapLibrary);

vi.mock("~/client/shared/styles/tailwind.css?url", () => ({
  default: "/app.css",
}));

const screenSize = { width: 1440, height: 900 };

class FixedResizeObserver {
  constructor(
    private readonly onSize: (
      entries: { contentRect: typeof screenSize }[],
    ) => void,
  ) {}

  observe() {
    this.onSize([{ contentRect: screenSize }]);
  }

  unobserve() {}

  disconnect() {}
}

class SilentIntersectionObserver {
  observe() {}

  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FixedResizeObserver);
  vi.stubGlobal("IntersectionObserver", SilentIntersectionObserver);
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  window.scrollTo = () => {};
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.setPointerCapture = () => {};
  bootstrapAppContainer();
});

afterEach(() => {
  cleanup();
  resetApp();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
