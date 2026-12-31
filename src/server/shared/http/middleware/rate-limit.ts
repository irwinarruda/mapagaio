import { createMiddleware } from "@tanstack/react-start";
import { getServer } from "~/server/production";
import {
  NotFoundException,
  TooManyRequestsException,
} from "~/server/shared/errors/application-errors";
import { createApiErrorResponse } from "~/server/shared/http/utils/api-error-response";
import { readClientAddress } from "~/server/shared/http/utils/client-address";
import { RequestLimits } from "~/server/shared/http/utils/request-limits";
import { ValidationException } from "~/shared/domain/domain-errors";

const RoomsPath = "/api/v1/rooms";
const WrongPassword = "wrong-password";

export const rateLimitMiddleware = createMiddleware({
  type: "request",
}).server(async ({ next, request, pathname }) => {
  const { limiter } = getServer();
  const client = readClientAddress(request);
  const { requests, newRooms, wrongGuesses } = RequestLimits;
  if (!limiter.spend(requests, client)) return refuse();
  const isNewRoom = pathname === RoomsPath && request.method === "POST";
  if (isNewRoom && !limiter.spend(newRooms, client)) return refuse();
  if (!pathname.startsWith(`${RoomsPath}/`)) return next();
  if (limiter.isSpent(wrongGuesses, client)) return refuse();
  try {
    return await next();
  } catch (error) {
    if (isWrongGuess(error)) limiter.spend(wrongGuesses, client);
    throw error;
  }
});

function refuse() {
  return createApiErrorResponse(new TooManyRequestsException());
}

function isWrongGuess(error: unknown) {
  if (error instanceof NotFoundException) return true;
  return (
    error instanceof ValidationException && error.message === WrongPassword
  );
}
