import { createMiddleware } from "@tanstack/react-start";
import { getServer } from "~/server/production";
import { resolvePrefs } from "~/shared/contracts/http/prefs-cookie";

export const prefsMiddleware = createMiddleware({
  type: "request",
}).server(async ({ next, pathname, request }) => {
  const { postHogToken, turnstileSiteKey } = getServer();
  const cookieHeader = request.headers.get("cookie") ?? "";
  return next({
    context: {
      prefs: resolvePrefs(
        cookieHeader,
        request.headers.get("accept-language") ?? "",
        pathname,
      ),
      postHogToken,
      turnstileSiteKey,
    },
  });
});
