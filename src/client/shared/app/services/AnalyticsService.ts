import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";

export type AnalyticsService = {
  startAnalytics(token?: string): void;
  viewPage(): void;
  reportError(error: unknown): void;
};

export const createAnalyticsService: ServiceCreator<AnalyticsService> = () => ({
  startAnalytics(token) {
    if (!token) return;
    const analyticsGateway = container.get("IAnalyticsGateway");
    analyticsGateway.start(token);
  },
  viewPage() {
    const analyticsGateway = container.get("IAnalyticsGateway");
    analyticsGateway.viewPage();
  },
  reportError(error) {
    const analyticsGateway = container.get("IAnalyticsGateway");
    analyticsGateway.captureError(error);
  },
});
