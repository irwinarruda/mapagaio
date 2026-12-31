export type Shared = {
  title?: string;
  text?: string;
  url?: string;
};

export type IShareGateway = {
  canShare(): boolean;
  share(content: Shared): Promise<void>;
  copy(text: string): Promise<void>;
};
