import { expect, test } from "vitest";
import { createEventStream } from "~/server/shared/http/utils/event-stream";

test("a reader that stops reading is dropped instead of filling the memory", async () => {
  let send: (data: unknown) => void = () => {};
  let isSubscribed = false;
  const response = createEventStream(
    new Request("http://pino.test/"),
    (push) => {
      send = push;
      isSubscribed = true;
      return () => {
        isSubscribed = false;
      };
    },
  );
  const snapshot = "x".repeat(100_000);
  for (let count = 0; count < 5; count += 1) send(snapshot);
  expect(isSubscribed).toBe(true);
  for (let count = 0; count < 10; count += 1) send(snapshot);
  expect(isSubscribed).toBe(false);

  const reader = response.body?.getReader();
  let chunks = 0;
  while (reader && !(await reader.read()).done) chunks += 1;
  expect(chunks).toBeLessThan(15);
});

function openStream(
  open: Parameters<typeof createEventStream>[1],
  signal?: AbortSignal,
) {
  return createEventStream(new Request("http://pino.test/", { signal }), open);
}

test("the server can end a stream, even while it opens", async () => {
  const leave = vi.fn();
  let close = () => {};
  const response = openStream((send, end) => {
    send("hello");
    close = end;
    return leave;
  });
  close();
  close();
  expect(leave).toHaveBeenCalledOnce();
  expect(await response.text()).toBe('data: "hello"\n\n');

  const leaveAtOnce = vi.fn();
  const refused = openStream((_send, end) => {
    end();
    return leaveAtOnce;
  });
  expect(leaveAtOnce).toHaveBeenCalledOnce();
  expect(await refused.text()).toBe("");
});

test("a reader already gone, and a stream that cannot open, leave no timer behind", () => {
  vi.useFakeTimers();
  const leave = vi.fn();
  openStream(() => leave, AbortSignal.abort());
  expect(leave).toHaveBeenCalledOnce();
  expect(() =>
    openStream(() => {
      throw new Error("no seat");
    }),
  ).toThrow("no seat");
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

test("a quiet stream says it is alive", async () => {
  vi.useFakeTimers();
  const response = openStream(() => () => {});
  vi.advanceTimersByTime(15_000);
  const reader = response.body?.getReader();
  const { value } = (await reader?.read()) ?? {};
  expect(new TextDecoder().decode(value)).toBe(": ping\n\n");
  await reader?.cancel();
  vi.useRealTimers();
});
