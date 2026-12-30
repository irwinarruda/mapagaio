import { z } from "zod/mini";

export const ApiErrorResponseDTO = z.object({
  message: z.string(),
  action: z.string(),
  name: z.string(),
  statusCode: z.int().check(z.minimum(400), z.maximum(599)),
  details: z.optional(z.unknown()),
});

export type ApiErrorResponseDTO = z.infer<typeof ApiErrorResponseDTO>;
