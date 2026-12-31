export type LoggerGateway = {
  error(message: string, cause: unknown): void;
};
