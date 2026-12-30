const heartbeatMs = 15_000;
const maxUnreadBytes = 1024 * 1024;

export function createEventStream(
  request: Request,
  open: (send: (data: unknown) => void, close: () => void) => () => void,
) {
  const encoder = new TextEncoder();
  let close: () => void = () => {};
  const unread = new ByteLengthQueuingStrategy({
    highWaterMark: maxUnreadBytes,
  });
  const source: UnderlyingDefaultSource<Uint8Array> = {
    start(controller) {
      let isOpen = true;
      let unsubscribe: (() => void) | undefined;
      const heartbeat = setInterval(() => write(": ping\n\n"), heartbeatMs);

      function write(text: string) {
        if (!isOpen) return;
        if ((controller.desiredSize ?? 0) <= 0) close();
        else controller.enqueue(encoder.encode(text));
      }

      close = () => {
        if (!isOpen) return;
        isOpen = false;
        clearInterval(heartbeat);
        unsubscribe?.();
        try {
          controller.close();
        } catch {}
      };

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
      close();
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
