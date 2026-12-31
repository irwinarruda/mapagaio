import { createRouter } from "@tanstack/react-router";
import { routeTree } from "~/routeTree.gen";

/**
 * The router takes a process with a `document` for a browser, and these tests
 * keep the browser and the server in one process. So this one is told.
 */
export function getRouter() {
  return createRouter({ routeTree, isServer: true });
}
