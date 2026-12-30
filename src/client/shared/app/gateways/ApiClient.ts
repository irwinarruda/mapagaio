import type { z } from "zod/mini";
import { parseApiError } from "~/client/shared/error/ApiError";
import type { Endpoint } from "~/shared/contracts/http/endpoint";

type Sent<Name extends string, Schema extends z.ZodMiniType> =
  z.input<Schema> extends void
    ? { [Key in Name]?: undefined }
    : { [Key in Name]: z.input<Schema> };

type EndpointCall<
  Params extends z.ZodMiniType,
  Body extends z.ZodMiniType,
> = Sent<"params", Params> &
  Sent<"body", Body> &
  Pick<RequestInit, "keepalive">;

const answerMs = 15_000;

export class ApiClient {
  async call<
    Params extends z.ZodMiniType,
    Body extends z.ZodMiniType,
    Result extends z.ZodMiniType,
  >(
    endpoint: Endpoint<Params, Body, Result>,
    { params, body, ...options }: EndpointCall<Params, Body>,
  ): Promise<z.output<Result>> {
    const request: RequestInit = {
      ...options,
      method: endpoint.method,
      signal: AbortSignal.timeout(answerMs),
    };
    if (endpoint.body) {
      request.headers = { "Content-Type": "application/json" };
      request.body = JSON.stringify(body);
    }
    const response = await fetch(toPath(endpoint.path, params), request);
    if (!response.ok) throw await parseApiError(response);
    if (!endpoint.result) return undefined as z.output<Result>;
    return endpoint.result.parse(await response.json());
  }
}

export function toPath(template: string, params: unknown) {
  const values = new Map(Object.entries(params ?? {}));
  return template.replace(/\$(\w+)/g, (_, name: string) =>
    encodeURIComponent(String(values.get(name))),
  );
}
