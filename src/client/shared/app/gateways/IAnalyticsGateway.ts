export const AnalyticsEvent = {
  RoomCreated: "room_created",
  RoomJoined: "room_joined",
  GuessConfirmed: "guess_confirmed",
} as const;
export type AnalyticsEvent = ValueOf<typeof AnalyticsEvent>;

export type AnalyticsProperties = {
  is_solo?: boolean;
  round_number?: number;
};

export type IAnalyticsGateway = {
  start(token: string): void;
  viewPage(): void;
  capture(event: AnalyticsEvent, properties?: AnalyticsProperties): void;
  captureError(error: unknown): void;
};
