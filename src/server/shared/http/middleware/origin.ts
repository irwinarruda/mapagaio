import { createMiddleware } from "@tanstack/react-start";
import { ForbiddenException } from "~/server/shared/errors/application-errors";

const safeMethods = ["GET", "HEAD", "OPTIONS"];
const otherSites = ["cross-site", "same-site"];

export const originMiddleware = createMiddleware({
  type: "request",
}).server(async ({ next, request, pathname }) => {
  const site = request.headers.get("sec-fetch-site") ?? "";
  const isCommand = !safeMethods.includes(request.method);
  if (pathname.startsWith("/api/") && isCommand && otherSites.includes(site)) {
    throw new ForbiddenException(
      "cross-site",
      "Send the request from the game's own page.",
    );
  }
  return next();
});
