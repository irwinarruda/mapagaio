import type { z } from "zod/mini";
import { InternalServerException } from "~/server/shared/errors/application-errors";
import { parseJsonRequest } from "~/server/shared/http/utils/json-request";
import type { Endpoint } from "~/shared/contracts/http/endpoint";

const maxBodyBytes = 4096;

export interface RouteRequest {
  request: Request;
  params: unknown;
}

export interface EndpointRequest<
  Params extends z.ZodMiniType,
  Body extends z.ZodMiniType,
> {
  request: Request;
  params: z.output<Params>;
  body: z.output<Body>;
  headers: Headers;
}

export function handle<
  Params extends z.ZodMiniType,
  Body extends z.ZodMiniType,
  Result extends z.ZodMiniType,
>(
  endpoint: Endpoint<Params, Body, Result>,
  handler: (
    input: EndpointRequest<Params, Body>,
  ) => Promise<z.input<Result> | Response>,
) {
  return async ({ request, params }: RouteRequest) => {
    const headers = new Headers();
    const result = await handler({
      request,
      headers,
      params: endpoint.params?.parse(params) as z.output<Params>,
      body: endpoint.body?.parse(
        await parseJsonRequest(request, maxBodyBytes),
      ) as z.output<Body>,
    });
    if (result instanceof Response) return result;
    const { status = 200 } = endpoint;
    if (!endpoint.result) return new Response(undefined, { status, headers });
    const answer = endpoint.result.safeParse(result);
    if (!answer.success) throw new InternalServerException(answer.error);
    return Response.json(answer.data, { status, headers });
  };
}
