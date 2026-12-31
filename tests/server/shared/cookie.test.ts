import { describe, expect, it } from "vitest";
import { isSecureRequest } from "~/server/shared/http/utils/cookie";

describe("isSecureRequest", () => {
  it.each([
    ["https://pino.test/", undefined, true],
    ["http://pino.test/", undefined, false],
    ["http://127.0.0.1:3000/", "https", true],
    ["http://127.0.0.1:3000/", "https, http", true],
    ["http://127.0.0.1:3000/", "http", false],
  ])("reads %s forwarded as %s", (url, forwardedProtocol, isSecure) => {
    const headers = new Headers();
    if (forwardedProtocol) headers.set("X-Forwarded-Proto", forwardedProtocol);

    expect(isSecureRequest(new Request(url, { headers }))).toBe(isSecure);
  });
});
