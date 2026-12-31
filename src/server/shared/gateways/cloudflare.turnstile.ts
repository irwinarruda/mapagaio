import { z } from "zod/mini";
import type { LoggerGateway } from "./logger";
import type { TurnstileCheck, TurnstileGateway } from "./turnstile";

export const DefaultTurnstileVerifyUrl =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const DefaultTurnstileHostnames = [
  "mapagaio.com",
  "www.mapagaio.com",
] as const;

const DefaultTimeoutMs = 5_000;
const TestKeyPrefix = /^[123]x0{10,}/i;
const KnownTestKeys = new Set([
  "1x00000000000000000000aa",
  "2x00000000000000000000ab",
  "1x00000000000000000000bb",
  "2x00000000000000000000bb",
  "3x00000000000000000000ff",
  "1x0000000000000000000000000000000aa",
  "2x0000000000000000000000000000000aa",
  "3x0000000000000000000000000000000aa",
]);

const SiteverifyResponse = z.object({
  success: z.boolean(),
  action: z.optional(z.string()),
  hostname: z.optional(z.string()),
});

export type CloudflareTurnstileOptions = {
  secret: string;
  hostnames: readonly string[];
  verifyUrl?: string;
  timeoutMs?: number;
  allowTestKeys?: boolean;
  fetcher?: typeof fetch;
  logger?: LoggerGateway;
};

export function isCloudflareTestKey(key: string) {
  const normalized = key.trim().toLowerCase();
  return KnownTestKeys.has(normalized) || TestKeyPrefix.test(normalized);
}

export class CloudflareTurnstileGateway implements TurnstileGateway {
  private readonly secret: string;
  private readonly hostnames: Set<string>;
  private readonly verifyUrl: string;
  private readonly timeoutMs: number;
  private readonly allowTestKeys: boolean;
  private readonly fetcher: typeof fetch;
  private readonly logger?: LoggerGateway;

  constructor({
    secret,
    hostnames,
    verifyUrl = DefaultTurnstileVerifyUrl,
    timeoutMs = DefaultTimeoutMs,
    allowTestKeys = false,
    fetcher = fetch,
    logger,
  }: CloudflareTurnstileOptions) {
    this.secret = secret.trim();
    this.hostnames = new Set(
      hostnames.map((host) => host.trim().toLowerCase()).filter(Boolean),
    );
    this.verifyUrl = verifyUrl;
    this.timeoutMs = timeoutMs;
    this.allowTestKeys = allowTestKeys;
    this.fetcher = fetcher;
    this.logger = logger;
  }

  async verify({ token, action, remoteIp }: TurnstileCheck) {
    const cleanedToken = token?.trim();
    if (!cleanedToken || !this.secret) return false;
    if (!this.allowTestKeys && isCloudflareTestKey(this.secret)) return false;
    const payload = new URLSearchParams({
      secret: this.secret,
      response: cleanedToken,
    });
    if (remoteIp && remoteIp !== "unknown") payload.set("remoteip", remoteIp);
    try {
      const response = await this.fetcher(this.verifyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: payload.toString(),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) return false;
      const parsed = SiteverifyResponse.safeParse(await response.json());
      if (!parsed.success) return false;
      const { success, action: returnedAction, hostname } = parsed.data;
      if (!success || returnedAction !== action || !hostname) return false;
      return this.hostnames.has(hostname.toLowerCase());
    } catch (error) {
      this.logger?.error("turnstile-verify", error);
      return false;
    }
  }
}
