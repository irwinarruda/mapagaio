export interface Shared {
  title?: string;
  text?: string;
  url?: string;
}

export interface IShareGateway {
  canShare(): boolean;
  share(content: Shared): Promise<void>;
  copy(text: string): Promise<void>;
}
