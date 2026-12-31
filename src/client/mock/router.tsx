import { createRouter } from "@tanstack/react-router";
import { bootstrapDevContainer } from "~/client/shared/container/dev";
import { routeTree } from "~/routeTree.gen";

export function getRouter() {
  bootstrapDevContainer();
  return createRouter({ routeTree, scrollRestoration: true });
}
