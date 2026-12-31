export const AnalyticsEvent = {
  MatchStarted: "match_started",
  MatchFinished: "match_finished",
} as const;
export type AnalyticsEvent = ValueOf<typeof AnalyticsEvent>;

export type AnalyticsProperties = {
  is_solo: boolean;
  player_count: number;
  round_count: number;
  round_seconds: number;
  scope: string;
};

export type AnalyticsGateway = {
  capture(event: AnalyticsEvent, properties: AnalyticsProperties): void;
};
