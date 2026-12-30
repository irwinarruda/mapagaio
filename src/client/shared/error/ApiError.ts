import { ApiErrorResponseDTO } from "~/shared/contracts/http/api-error";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  const body = await readContractErrorBody(response);
  if (body?.success) {
    return new ApiError(body.data.message, response.status);
  }
  return new ApiError(
    `Request failed with ${response.status}`,
    response.status,
  );
}

async function readContractErrorBody(response: Response) {
  try {
    return ApiErrorResponseDTO.safeParse(await response.json());
  } catch {
    return undefined;
  }
}
