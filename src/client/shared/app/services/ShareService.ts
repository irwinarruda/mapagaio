import type { Shared } from "~/client/shared/app/gateways/IShareGateway";
import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";

export type ShareService = {
  copiedText?: string;
  canShare(): boolean;
  share(content: Shared): Promise<void>;
  copyText(text: string): Promise<void>;
};

const CopiedMs = 2_000;

export const createShareService: ServiceCreator<ShareService> = (set) => {
  let forgetting: ReturnType<typeof setTimeout> | undefined;

  return {
    copiedText: undefined,
    canShare() {
      const shareGateway = container.get("IShareGateway");
      return shareGateway.canShare();
    },
    async share(content) {
      try {
        const shareGateway = container.get("IShareGateway");
        await shareGateway.share(content);
      } catch {}
    },
    async copyText(text) {
      try {
        const shareGateway = container.get("IShareGateway");
        await shareGateway.copy(text);
      } catch {
        return;
      }
      clearTimeout(forgetting);
      set({ copiedText: text });
      forgetting = setTimeout(() => set({ copiedText: undefined }), CopiedMs);
    },
  };
};
