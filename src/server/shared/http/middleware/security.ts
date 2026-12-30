import { createMiddleware } from "@tanstack/react-start";
import { isSecureRequest } from "~/server/shared/http/utils/cookie";
import { applySecurityHeaders } from "~/server/shared/http/utils/security-headers";

export const securityMiddleware = createMiddleware({
  type: "request",
}).server(async ({ next, request }) => {
  const result = await next();
  applySecurityHeaders(result.response.headers, isSecureRequest(request));
  return result;
});
