export const SecurityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-XSS-Protection": "0",
} as const;

export const ContentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://www.youtube.com https://challenges.cloudflare.com https://static.cloudflareinsights.com/beacon.min.js/",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tiles.openfreemap.org",
  "font-src 'self'",
  "connect-src 'self' https://tiles.openfreemap.org https://us.i.posthog.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const StrictTransportSecurity = "max-age=31536000";

export function applySecurityHeaders(headers: Headers, isSecure = false): void {
  if (isSecure) {
    headers.set("Strict-Transport-Security", StrictTransportSecurity);
  }
  for (const [name, value] of Object.entries(SecurityHeaders)) {
    headers.set(name, value);
  }
  headers.set("Content-Security-Policy", ContentSecurityPolicy);
}
