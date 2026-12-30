export class Cookie {
  static get(cookieHeader: string, name: string): string | undefined {
    if (!cookieHeader) return undefined;
    for (const part of cookieHeader.split(";")) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === name) {
        return part.slice(idx + 1).trim();
      }
    }
    return undefined;
  }

  static set(
    headers: Headers,
    name: string,
    value: string,
    options: CookieOptions = {},
  ): void {
    const parts = [`${name}=${value}`, "HttpOnly", "Path=/"];
    if (options.maxAge !== undefined) {
      parts.push(`Max-Age=${options.maxAge}`);
    }
    if (options.secure) {
      parts.push("Secure");
    }
    parts.push("SameSite=Lax");
    headers.append("Set-Cookie", parts.join("; "));
  }
}

export interface CookieOptions {
  maxAge?: number;
  secure?: boolean;
}

export function isSecureRequest(request: Request): boolean {
  const forwardedProtocol = request.headers
    .get("X-Forwarded-Proto")
    ?.split(",")[0]
    ?.trim();
  return (forwardedProtocol ?? new URL(request.url).protocol).startsWith(
    "https",
  );
}
