import type { TurnstileAction } from "~/shared/contracts/http/turnstile";

export type TurnstileCheck = {
  token?: string;
  action: TurnstileAction;
  remoteIp?: string;
};

export type TurnstileGateway = {
  verify(check: TurnstileCheck): Promise<boolean>;
};
