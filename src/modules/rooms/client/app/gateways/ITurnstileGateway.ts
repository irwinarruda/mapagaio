import type { TurnstileAction } from "~/shared/contracts/http/turnstile";

export const TurnstileStatus = {
  Ready: "ready",
  Cancelled: "cancelled",
  Failed: "failed",
} as const;
export type TurnstileStatus = ValueOf<typeof TurnstileStatus>;

export type TurnstileResult =
  | { status: typeof TurnstileStatus.Ready; token?: string }
  | { status: typeof TurnstileStatus.Cancelled }
  | { status: typeof TurnstileStatus.Failed };

export type ITurnstileGateway = {
  preload(): void;
  getToken(action: TurnstileAction): Promise<TurnstileResult>;
};
