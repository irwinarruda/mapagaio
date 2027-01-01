import type { TurnstileAction } from "~/shared/contracts/http/turnstile";
import {
  type ITurnstileGateway,
  type TurnstileResult,
  TurnstileStatus,
} from "./ITurnstileGateway";

export class TestTurnstileGateway implements ITurnstileGateway {
  private nextId = 0;

  preload() {}

  async getToken(action: TurnstileAction): Promise<TurnstileResult> {
    this.nextId += 1;
    return {
      status: TurnstileStatus.Ready,
      token: `test-${action}-${this.nextId}`,
    };
  }
}
