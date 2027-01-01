import { createMiddleware, createStart } from "@tanstack/react-start";
import { resolvePrefs } from "~/shared/contracts/http/prefs-cookie";

export const ServerPathPrefixes = ["/api/"];

const prefsMiddleware = createMiddleware({ type: "request" }).server(
  async ({ next, pathname, request: { headers } }) =>
    next({
      context: {
        prefs: resolvePrefs(
          headers.get("cookie") ?? "",
          headers.get("accept-language") ?? "",
          pathname,
        ),
      },
    }),
);

const noBackendMiddleware = createMiddleware({ type: "request" }).server(
  async ({ next, pathname }) => {
    if (!isServerPath(pathname)) return next();
    throw Response.json(
      { message: `Mock mode has no backend: ${pathname}` },
      { status: 501 },
    );
  },
);

export function isServerPath(pathname: string) {
  return ServerPathPrefixes.some((prefix) => pathname.startsWith(prefix));
}

export const startInstance = createStart(() => ({
  requestMiddleware: [prefsMiddleware, noBackendMiddleware],
}));
