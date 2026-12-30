import { createMiddleware } from "@tanstack/react-start";
import { getServer } from "~/server/production";
import { createApiErrorResponse } from "~/server/shared/http/utils/api-error-response";

export const errorMiddleware = createMiddleware({
  type: "request",
}).server(async ({ next, pathname }) => {
  try {
    return await next();
  } catch (error) {
    if (!pathname.startsWith("/api/")) throw error;
    const response = createApiErrorResponse(error);
    if (response.status >= 500) getServer().logger.error(pathname, error);
    return response;
  }
});
