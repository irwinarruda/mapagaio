import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { resetMockDb } from "~/client/mock/db";
import { bootstrapDevContainer } from "~/client/shared/container/dev";
import { useApp } from "~/client/shared/stores/app";
import { routeTree } from "~/routeTree.gen";
import { PREFS_COOKIE_NAME } from "~/shared/contracts/http/prefs-cookie";
import { clickMap } from "./fake-map";

// The room loads these while a player types a name. A test types no name, and
// Vite compiles a file when it is first asked for, so they are asked for here.
import "~/modules/rooms/client/screens/FinalScreen";
import "~/modules/rooms/client/screens/LobbyScreen";
import "~/modules/rooms/client/screens/MatchScreen";

/**
 * The whole app in jsdom: its routes, its screens and its store, on the demo
 * rooms. The clock is vitest's, so what takes a friend five seconds is `pass`.
 */
export async function openApp(path: string) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  resetMockDb();
  bootstrapDevContainer();
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree, history });
  await act(async () => {
    render(<RouterProvider router={router} />, {
      container: document as unknown as HTMLElement,
    });
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  return { user, router };
}

/** Finds words as a person reads them, whatever elements they are spread over. */
export async function see(words: string) {
  const [found] = await screen.findAllByText((_, element) => {
    if (!element || !hasWords(element, words)) return false;
    return ![...element.children].some((child) => hasWords(child, words));
  });
  if (!found) throw new Error(`"${words}" is not on the screen.`);
  return found;
}

function hasWords(element: Element, words: string) {
  return element.textContent?.includes(words) ?? false;
}

export async function openRoom(code: string, text: string) {
  const app = await openApp(`/r/${code}`);
  await see(text);
  return app;
}

export async function pass(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

export function press(name: string | RegExp) {
  return screen.getByRole("button", { name });
}

export async function dropPin(
  user: ReturnType<typeof userEvent.setup>,
  place = { lat: -8, lng: -35 },
) {
  await user.click(press("Make a guess"));
  act(() => clickMap(place));
  await screen.findByRole("button", { name: "Confirm guess" });
}

export function resetApp() {
  useApp.getState().closeVideo();
  useApp.getState().closeRoom();
  useApp.setState(useApp.getInitialState(), true);
  resetMockDb();
  localStorage.clear();
  // biome-ignore lint/suspicious/noDocumentCookie: the app writes it like this
  document.cookie = `${PREFS_COOKIE_NAME}=;path=/;max-age=0`;
  document.documentElement.removeAttribute("lang");
  document.documentElement.removeAttribute("data-theme");
  Reflect.deleteProperty(window, "YT");
}
