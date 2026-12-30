import type { ApiErrorResponseDTO } from "~/shared/contracts/http/api-error";

export class AppError extends Error {
  constructor(
    message: string,
    public readonly action: string,
    override readonly name: string,
    public readonly statusCode: number,
  ) {
    super(message);
  }

  toResponse(): ApiErrorResponseDTO {
    return {
      message: this.message,
      action: this.action,
      name: this.name,
      statusCode: this.statusCode,
    };
  }
}

export class NotFoundException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "The resource was not found",
      action ?? "Change the filters and try again",
      "NotFoundException",
      404,
    );
  }
}

export class UnauthorizedException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "The authentication data is invalid.",
      action ?? "Adjust the provided data and try again.",
      "UnauthorizedException",
      401,
    );
  }
}

export class ForbiddenException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "You are not allowed to use this functionality.",
      action ?? "Adjust the provided data and try again.",
      "ForbiddenException",
      403,
    );
  }
}

export class UnsupportedMediaTypeException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "The request content type is not supported.",
      action ?? "Send the request with a supported content type.",
      "UnsupportedMediaTypeException",
      415,
    );
  }
}

export class PayloadTooLargeException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "The request body is too large.",
      action ?? "Reduce the request size and try again.",
      "PayloadTooLargeException",
      413,
    );
  }
}

export class TooManyRequestsException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "too-many-requests",
      action ?? "Wait a moment and try again.",
      "TooManyRequestsException",
      429,
    );
  }
}

export class ServiceUnavailableException extends AppError {
  constructor(message?: string, action?: string) {
    super(
      message ?? "The service is not available right now.",
      action ?? "Try again in a few minutes.",
      "ServiceUnavailableException",
      503,
    );
  }
}

export class InternalServerException extends AppError {
  constructor(cause?: Error) {
    super(
      "An unexpected internal error occurred.",
      "Please contact our support team for assistance.",
      "InternalServerException",
      500,
    );
    if (cause) this.cause = cause;
  }
}
