import type { z } from "zod/mini";

export const HttpMethod = {
  Get: "GET",
  Post: "POST",
  Put: "PUT",
  Patch: "PATCH",
  Delete: "DELETE",
} as const;
export type HttpMethod = ValueOf<typeof HttpMethod>;

export interface Endpoint<
  Params extends z.ZodMiniType = z.ZodMiniType,
  Body extends z.ZodMiniType = z.ZodMiniType,
  Result extends z.ZodMiniType = z.ZodMiniType,
> {
  method: HttpMethod;
  path: string;
  params?: Params;
  body?: Body;
  result?: Result;
  status?: number;
}

export function defineEndpoint<
  Params extends z.ZodMiniType = z.ZodMiniVoid,
  Body extends z.ZodMiniType = z.ZodMiniVoid,
  Result extends z.ZodMiniType = z.ZodMiniVoid,
>(endpoint: Endpoint<Params, Body, Result>) {
  return endpoint;
}
