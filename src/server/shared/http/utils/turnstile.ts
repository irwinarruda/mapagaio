import { ForbiddenException } from "~/server/shared/errors/application-errors";
import type { TurnstileGateway } from "~/server/shared/gateways/turnstile";
import type { TurnstileAction } from "~/shared/contracts/http/turnstile";
import { readClientIp } from "./client-address";

export async function verifyTurnstile(
  turnstile: TurnstileGateway,
  token: string | undefined,
  action: TurnstileAction,
  request: Request,
) {
  const isVerified = await turnstile.verify({
    token,
    action,
    remoteIp: readClientIp(request),
  });
  if (!isVerified) {
    throw new ForbiddenException(
      "captcha-failed",
      "Verification failed. Try again.",
    );
  }
}
