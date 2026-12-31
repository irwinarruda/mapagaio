import type { StoreApi, UseBoundStore } from "zustand";
import { bootstrapAppContainer } from "~/client/shared/container/app";
import type { AppServices } from "~/client/shared/stores/app";
import { createAppStore } from "~/tests/support/create-service-store";
import { Visitor } from "./backend";

const reconnectMs = 3_000;

/**
 * A browser with the app in it, and no screen: the store everything is read
 * from and acted through, on the adapters the app ships. Only what a page gets
 * from its browser is ours: the network, the storage, sleeping and waking up.
 */
export class AppBrowser extends Visitor {
  private readonly storage = new Map<string, string>();
  private readonly page = Object.assign(new EventTarget(), {
    hidden: false,
    cookie: "",
  });

  /** A visit, or a reload when the browser was here before. */
  openApp(): UseBoundStore<StoreApi<AppServices>> {
    const browser = this;
    const { page, storage } = this;
    this.close();
    vi.stubGlobal("self", page);
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", page);
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      browser.fetch(path, init),
    );
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.stubGlobal(
      "EventSource",
      class extends BrowserEventSource {
        constructor(path: string) {
          super(browser, path);
        }
      },
    );
    bootstrapAppContainer();
    const store = createAppStore();
    store.getState().loadPlayer();
    return store;
  }

  loseConnection() {
    this.isOffline = true;
    this.close();
  }

  findConnection() {
    this.isOffline = false;
    this.page.dispatchEvent(new Event("online"));
  }

  fallAsleep() {
    this.page.hidden = true;
    this.page.dispatchEvent(new Event("visibilitychange"));
    this.loseConnection();
  }

  wakeUp() {
    this.isOffline = false;
    this.page.hidden = false;
    this.page.dispatchEvent(new Event("visibilitychange"));
  }
}

class BrowserEventSource {
  static readonly CLOSED = 2;
  readyState = 0;
  onmessage?: (event: { data: string }) => void;
  onerror?: () => void;
  private connection = new AbortController();

  constructor(
    private readonly browser: Visitor,
    private readonly path: string,
  ) {
    void this.run();
  }

  close() {
    this.readyState = BrowserEventSource.CLOSED;
    this.connection.abort();
  }

  private get isClosed() {
    return this.readyState === BrowserEventSource.CLOSED;
  }

  private async run() {
    this.connection = new AbortController();
    const isRefused = await this.browser
      .connect(
        this.path,
        (data) => {
          if (!this.isClosed) this.onmessage?.({ data });
        },
        this.connection,
      )
      .catch(() => false);
    if (this.isClosed) return;
    this.readyState = isRefused ? BrowserEventSource.CLOSED : 0;
    this.onerror?.();
    if (isRefused) return;
    setTimeout(() => {
      if (!this.isClosed) void this.run();
    }, reconnectMs);
  }
}
