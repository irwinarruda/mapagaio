import { createStart } from "@tanstack/react-start";
import { errorMiddleware } from "~/server/shared/http/middleware/error";
import { originMiddleware } from "~/server/shared/http/middleware/origin";
import { prefsMiddleware } from "~/server/shared/http/middleware/prefs";
import { rateLimitMiddleware } from "~/server/shared/http/middleware/rate-limit";
import { securityMiddleware } from "~/server/shared/http/middleware/security";

export const startInstance = createStart(() => ({
  requestMiddleware: [
    prefsMiddleware,
    securityMiddleware,
    errorMiddleware,
    originMiddleware,
    rateLimitMiddleware,
  ],
}));
