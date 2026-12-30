import { UnauthorizedException } from "~/server/shared/errors/application-errors";
import { Cookie, isSecureRequest } from "~/server/shared/http/utils/cookie";

const sessionCookie = "mapagaio-session";
const sessionMaxAgeSeconds = 30 * 24 * 60 * 60;
const sessionPattern = /^[\w-]{16,64}$/;

export function readSession(request: Request) {
  const session = Cookie.get(
    request.headers.get("cookie") ?? "",
    sessionCookie,
  );
  return session && sessionPattern.test(session) ? session : undefined;
}

export function requireSession(request: Request) {
  const session = readSession(request);
  if (!session) {
    throw new UnauthorizedException("not-a-player", "Join the room first.");
  }
  return session;
}

export function ensureSession(request: Request, headers: Headers) {
  const session = readSession(request) ?? crypto.randomUUID();
  Cookie.set(headers, sessionCookie, session, {
    maxAge: sessionMaxAgeSeconds,
    secure: isSecureRequest(request),
  });
  return session;
}
