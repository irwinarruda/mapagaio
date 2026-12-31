export class ValidationException extends Error {
  constructor(
    message: string,
    public readonly action = "Adjust the provided data and try again.",
  ) {
    super(message);
    this.name = "ValidationException";
  }
}

export function assertValid(
  condition: unknown,
  message: string,
  action?: string,
): asserts condition {
  if (!condition) throw new ValidationException(message, action);
}
