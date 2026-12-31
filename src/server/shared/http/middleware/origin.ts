import { createMiddleware } from "@tanstack/react-start";
import { ForbiddenException } from "~/server/shared/errors/application-errors";

const SafeMethods = ["GET", "HEAD", "OPTIONS"];
const OtherSites = ["cross-site", "same-site"];

export const originMiddleware = createMiddleware({
  type: "request",
}).server(async ({ next, request, pathname }) => {
  const site = request.headers.get("sec-fetch-site") ?? "";
  const isCommand = !SafeMethods.includes(request.method);
  if (pathname.startsWith("/api/") && isCommand && OtherSites.includes(site)) {
    throw new ForbiddenException(
      "cross-site",
      "Send the request from the game's own page.",
    );
  }
  return next();
});
