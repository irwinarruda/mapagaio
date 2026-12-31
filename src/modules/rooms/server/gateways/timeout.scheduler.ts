import type { SchedulerGateway } from "./scheduler";

export class TimeoutSchedulerGateway implements SchedulerGateway {
  runAt(time: number, run: () => void) {
    const timer = setTimeout(run, Math.max(0, time - Date.now()));
    timer.unref();
    return () => clearTimeout(timer);
  }
}
