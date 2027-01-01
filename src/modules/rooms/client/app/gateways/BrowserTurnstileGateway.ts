import type { TurnstileAction } from "~/shared/contracts/http/turnstile";
import {
  type ITurnstileGateway,
  type TurnstileResult,
  TurnstileStatus,
} from "./ITurnstileGateway";

type TurnstileWidgetOptions = {
  sitekey: string;
  action: TurnstileAction;
  appearance: string;
  theme: string;
  language: string;
  callback(token: string): void;
  "error-callback"(): void;
  "expired-callback"(): void;
  "timeout-callback"(): void;
  "before-interactive-callback"(): void;
  "after-interactive-callback"(): void;
};

type TurnstileApi = {
  render(element: HTMLElement, options: TurnstileWidgetOptions): string;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const ScriptUrl =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SiteKeyMeta = 'meta[name="turnstile-site-key"]';
const BackgroundTimeoutMs = 20_000;

let api: Promise<TurnstileApi> | undefined;

function readSiteKey() {
  if (typeof document.querySelector !== "function") return undefined;
  const value = document
    .querySelector(SiteKeyMeta)
    ?.getAttribute("content")
    ?.trim();
  return value || undefined;
}

function readTheme() {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "auto";
}

function readLanguage() {
  return (document.documentElement.lang || "en").toLowerCase();
}

function loadApi() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  api ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = ScriptUrl;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
        return;
      }
      api = undefined;
      reject(new Error("Turnstile did not load."));
    };
    script.onerror = () => {
      api = undefined;
      script.remove();
      reject(new Error("Turnstile did not load."));
    };
    document.head.append(script);
  });
  return api;
}

function createOverlay(onCancel: () => void) {
  const overlay = document.createElement("div");
  overlay.className =
    "fixed inset-0 z-50 hidden place-items-center bg-scrim/60 p-4";
  overlay.setAttribute("aria-hidden", "true");
  const card = document.createElement("div");
  card.className =
    "flex flex-col items-end gap-2 rounded-2xl border border-line bg-surface p-5 shadow-xl";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.className =
    "flex size-8 items-center justify-center rounded-lg text-fg-muted text-xl leading-none hover:bg-hover hover:text-fg";
  close.addEventListener("click", onCancel);
  const slot = document.createElement("div");
  card.append(close, slot);
  overlay.append(card);
  document.body.append(overlay);
  return {
    slot,
    show() {
      overlay.classList.remove("hidden");
      overlay.classList.add("grid");
      overlay.setAttribute("aria-hidden", "false");
    },
    hide() {
      overlay.classList.remove("grid");
      overlay.classList.add("hidden");
      overlay.setAttribute("aria-hidden", "true");
    },
    destroy() {
      overlay.remove();
    },
  };
}

export class BrowserTurnstileGateway implements ITurnstileGateway {
  preload() {
    if (readSiteKey()) void loadApi().catch(() => {});
  }

  async getToken(action: TurnstileAction): Promise<TurnstileResult> {
    if (typeof document === "undefined") {
      return { status: TurnstileStatus.Ready };
    }
    const sitekey = readSiteKey();
    if (!sitekey) return { status: TurnstileStatus.Ready };
    let turnstile: TurnstileApi;
    try {
      turnstile = await loadApi();
    } catch {
      return { status: TurnstileStatus.Failed };
    }
    return new Promise<TurnstileResult>((resolve) => {
      let isDone = false;
      let widgetId: string | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const overlay = createOverlay(() =>
        finish({ status: TurnstileStatus.Cancelled }),
      );

      function finish(result: TurnstileResult) {
        if (isDone) return;
        isDone = true;
        clearTimeout(timer);
        if (widgetId !== undefined) {
          try {
            turnstile.remove(widgetId);
          } catch {}
        }
        overlay.destroy();
        resolve(result);
      }

      timer = setTimeout(
        () => finish({ status: TurnstileStatus.Failed }),
        BackgroundTimeoutMs,
      );

      try {
        widgetId = turnstile.render(overlay.slot, {
          sitekey,
          action,
          appearance: "interaction-only",
          theme: readTheme(),
          language: readLanguage(),
          callback(token) {
            finish({ status: TurnstileStatus.Ready, token });
          },
          "error-callback"() {
            finish({ status: TurnstileStatus.Failed });
          },
          "expired-callback"() {
            finish({ status: TurnstileStatus.Failed });
          },
          "timeout-callback"() {
            finish({ status: TurnstileStatus.Failed });
          },
          "before-interactive-callback"() {
            clearTimeout(timer);
            overlay.show();
          },
          "after-interactive-callback"() {
            overlay.hide();
          },
        });
      } catch {
        finish({ status: TurnstileStatus.Failed });
      }
    });
  }
}
