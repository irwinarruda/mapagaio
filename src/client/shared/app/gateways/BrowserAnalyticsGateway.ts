import type { PostHog } from "posthog-js/dist/module.slim.no-external";
import type {
  AnalyticsEvent,
  AnalyticsProperties,
  IAnalyticsGateway,
} from "./IAnalyticsGateway";

export class BrowserAnalyticsGateway implements IAnalyticsGateway {
  private loading?: Promise<PostHog | undefined>;

  start(token: string) {
    this.loading ??= loadPostHog(token).catch(() => undefined);
  }

  viewPage() {
    const { href, pathname } = window.location;
    const page = { $current_url: href, $pathname: pathname };
    const timestamp = new Date();
    void this.send((postHog) =>
      postHog.capture("$pageview", page, { timestamp }),
    );
  }

  capture(event: AnalyticsEvent, properties?: AnalyticsProperties) {
    void this.send((postHog) => postHog.capture(event, properties));
  }

  captureError(error: unknown) {
    void this.send((postHog) => postHog.captureException(error));
  }

  private async send(deliver: (postHog: PostHog) => void) {
    const postHog = await this.loading;
    if (postHog) deliver(postHog);
  }
}

async function loadPostHog(token: string) {
  const { openPostHog } = await import("~/client/shared/utils/postHog");
  return openPostHog(token);
}
