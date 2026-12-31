import { UnauthorizedException } from "~/server/shared/errors/application-errors";
import { getCookie, isSecureRequest, setCookie } from "./cookie";

const SessionCookie = "mapagaio-session";
const SessionMaxAgeSeconds = 30 * 24 * 60 * 60;
const SessionPattern = /^[\w-]{16,64}$/;

export function readSession(request: Request) {
  const session = getCookie(request.headers.get("cookie") ?? "", SessionCookie);
  return session && SessionPattern.test(session) ? session : undefined;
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
  setCookie(headers, SessionCookie, session, {
    maxAge: SessionMaxAgeSeconds,
    secure: isSecureRequest(request),
  });
  return session;
}
