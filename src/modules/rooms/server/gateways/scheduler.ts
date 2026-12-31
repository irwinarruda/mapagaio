export type SchedulerGateway = {
  runAt(time: number, run: () => void): () => void;
};
