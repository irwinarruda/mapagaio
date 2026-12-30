import { createRouter } from "@tanstack/react-router";
import { bootstrapAppContainer } from "~/client/shared/container/app";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  bootstrapAppContainer();
  return createRouter({ routeTree, scrollRestoration: true });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
