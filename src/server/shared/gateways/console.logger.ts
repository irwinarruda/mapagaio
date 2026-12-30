import type { LoggerGateway } from "./logger";

export class ConsoleLoggerGateway implements LoggerGateway {
  error(message: string, cause: unknown) {
    console.error(message, cause);
  }
}
