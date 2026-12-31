import { TimeoutSchedulerGateway } from "~/modules/rooms/server/gateways/timeout.scheduler";
import type { AnalyticsGateway } from "~/server/shared/gateways/analytics";
import {
  CloudflareTurnstileGateway,
  DefaultTurnstileHostnames,
  DefaultTurnstileVerifyUrl,
  isCloudflareTestKey,
} from "~/server/shared/gateways/cloudflare.turnstile";
import { ConsoleLoggerGateway } from "~/server/shared/gateways/console.logger";
import type { LoggerGateway } from "~/server/shared/gateways/logger";
import { PostHogAnalyticsGateway } from "~/server/shared/gateways/posthog.analytics";
import type { TurnstileGateway } from "~/server/shared/gateways/turnstile";
import { createServer, type Server } from "./server";

const DevHostnames = ["localhost", "127.0.0.1", "example.com"] as const;

let server: Server | undefined;

function readHostnames(raw: string | undefined) {
  const parsed = raw
    ?.split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return parsed && parsed.length > 0 ? parsed : [...DefaultTurnstileHostnames];
}

function buildTurnstile(logger: LoggerGateway): {
  gateway: TurnstileGateway;
  siteKey: string;
} {
  const secret = process.env.TURNSTILE_SECRET?.trim() ?? "";
  const rawSiteKey = process.env.TURNSTILE_SITE_KEY?.trim() ?? "";
  const verifyUrl =
    process.env.TURNSTILE_VERIFY_URL?.trim() || DefaultTurnstileVerifyUrl;
  const hostnames = readHostnames(process.env.TURNSTILE_HOSTNAMES);

  if (import.meta.env.DEV) {
    if (!secret) {
      return {
        gateway: {
          async verify() {
            return true;
          },
        },
        siteKey: "",
      };
    }
    return {
      gateway: new CloudflareTurnstileGateway({
        secret,
        hostnames: [...hostnames, ...DevHostnames],
        verifyUrl,
        allowTestKeys: true,
        logger,
      }),
      siteKey: rawSiteKey,
    };
  }

  if (!secret || isCloudflareTestKey(secret)) {
    logger.error(
      "turnstile-misconfigured",
      "TURNSTILE_SECRET is missing or uses a Cloudflare test key.",
    );
  }
  const siteKey =
    rawSiteKey && !isCloudflareTestKey(rawSiteKey) ? rawSiteKey : "";
  return {
    gateway: new CloudflareTurnstileGateway({
      secret,
      hostnames,
      verifyUrl,
      allowTestKeys: false,
      logger,
    }),
    siteKey,
  };
}

function buildAnalytics(
  logger: LoggerGateway,
  token?: string,
): AnalyticsGateway {
  if (!token) return { capture() {} };
  const host = process.env.POSTHOG_HOST?.trim() || undefined;
  return new PostHogAnalyticsGateway({ token, host, logger });
}

export function getServer(): Server {
  if (!server) {
    const logger = new ConsoleLoggerGateway();
    const { gateway: turnstile, siteKey: turnstileSiteKey } =
      buildTurnstile(logger);
    const postHogToken = process.env.POSTHOG_TOKEN?.trim() || undefined;
    server = createServer(
      {
        analytics: buildAnalytics(logger, postHogToken),
        logger,
        scheduler: new TimeoutSchedulerGateway(),
        turnstile,
      },
      { clock: Date.now, random: Math.random, postHogToken, turnstileSiteKey },
    );
  }
  return server;
}
