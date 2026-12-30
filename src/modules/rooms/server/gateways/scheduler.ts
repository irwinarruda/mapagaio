export interface SchedulerGateway {
  runAt(time: number, run: () => void): () => void;
}
