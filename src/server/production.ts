import { TimeoutSchedulerGateway } from "~/modules/rooms/server/gateways/timeout.scheduler";
import { createServer, type Server } from "~/server/server";
import { ConsoleLoggerGateway } from "~/server/shared/gateways/console.logger";

let server: Server | undefined;

export function getServer(): Server {
  server ??= createServer(
    {
      logger: new ConsoleLoggerGateway(),
      scheduler: new TimeoutSchedulerGateway(),
    },
    { clock: Date.now, random: Math.random },
  );
  return server;
}
