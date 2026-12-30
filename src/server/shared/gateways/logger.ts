export interface LoggerGateway {
  error(message: string, cause: unknown): void;
}
