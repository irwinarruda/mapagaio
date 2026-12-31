import { z } from "zod/mini";
import { createApiErrorResponse } from "~/server/shared/http/utils/api-error-response";
import { handle } from "~/server/shared/http/utils/handle";

const endpoint = {
  method: "GET",
  path: "/api/v1/count",
  result: z.object({ count: z.number() }),
} as const;

test("an answer the server got wrong is its own fault, and says nothing of why", async () => {
  const answer = handle(endpoint, async () => JSON.parse('{"count":"secret"}'));
  const request = new Request("http://pino.test/api/v1/count");
  const failure = await answer({ request, params: {} }).catch((error) => error);
  const response = createApiErrorResponse(failure);
  expect(response.status).toBe(500);
  expect(failure.cause).toBeInstanceOf(z.core.$ZodError);
  expect(await response.text()).not.toMatch(/count|secret|issues/);
});
