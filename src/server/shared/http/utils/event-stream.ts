const HeartbeatMs = 15_000;
const MaxUnreadBytes = 1024 * 1024;

export function createEventStream(
  request: Request,
  open: (send: (data: unknown) => void, close: () => void) => () => void,
) {
  const encoder = new TextEncoder();
  let stop: (() => void) | undefined;
  const unread = new ByteLengthQueuingStrategy({
    highWaterMark: MaxUnreadBytes,
  });
  const source: UnderlyingDefaultSource<Uint8Array> = {
    start(controller) {
      let isOpen = true;
      let unsubscribe: (() => void) | undefined;
      const heartbeat = setInterval(() => write(": ping\n\n"), HeartbeatMs);

      function write(text: string) {
        if (!isOpen) return;
        if ((controller.desiredSize ?? 0) <= 0) close();
        else controller.enqueue(encoder.encode(text));
      }

      function close() {
        if (!isOpen) return;
        isOpen = false;
        clearInterval(heartbeat);
        if (unsubscribe) unsubscribe();
        try {
          controller.close();
        } catch {}
      }

      stop = close;
      try {
        unsubscribe = open(
          (data) => write(`data: ${JSON.stringify(data)}\n\n`),
          close,
        );
      } catch (error) {
        clearInterval(heartbeat);
        throw error;
      }
      if (!isOpen) unsubscribe();
      if (request.signal.aborted) close();
      request.signal.addEventListener("abort", close);
    },
    cancel() {
      if (stop) stop();
    },
  };
  return new Response(new ReadableStream(source, unread), {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
