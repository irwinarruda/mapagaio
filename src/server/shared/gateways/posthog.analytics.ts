import type { PostHog } from "posthog-node";
import type {
  AnalyticsEvent,
  AnalyticsGateway,
  AnalyticsProperties,
} from "./analytics";
import type { LoggerGateway } from "./logger";

const DefaultPostHogHost = "https://us.i.posthog.com";

export type PostHogAnalyticsOptions = {
  token: string;
  host?: string;
  logger: LoggerGateway;
};

export class PostHogAnalyticsGateway implements AnalyticsGateway {
  private loading?: Promise<PostHog>;

  constructor(private readonly options: PostHogAnalyticsOptions) {}

  capture(event: AnalyticsEvent, properties: AnalyticsProperties) {
    this.send(event, properties).catch((error) =>
      this.options.logger.error("analytics", error),
    );
  }

  private async send(event: AnalyticsEvent, properties: AnalyticsProperties) {
    this.loading ??= loadPostHog(this.options);
    const postHog = await this.loading;
    postHog.capture({ event, properties });
  }
}

async function loadPostHog({
  token,
  host = DefaultPostHogHost,
}: PostHogAnalyticsOptions) {
  const { PostHog } = await import("posthog-node");
  return new PostHog(token, { host, flushAt: 1 });
}
