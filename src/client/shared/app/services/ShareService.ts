import type { Shared } from "~/client/shared/app/gateways/IShareGateway";
import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";

export interface ShareService {
  copiedText?: string;
  canShare: () => boolean;
  share: (content: Shared) => Promise<void>;
  copyText: (text: string) => Promise<void>;
}

const copiedMs = 2_000;

export const createShareService: ServiceCreator<ShareService> = (set) => {
  let forgetting: ReturnType<typeof setTimeout> | undefined;

  return {
    copiedText: undefined,
    canShare: () => container.get("IShareGateway").canShare(),

    async share(content) {
      try {
        await container.get("IShareGateway").share(content);
      } catch {}
    },

    async copyText(text) {
      try {
        await container.get("IShareGateway").copy(text);
      } catch {
        return;
      }
      clearTimeout(forgetting);
      set({ copiedText: text });
      forgetting = setTimeout(() => set({ copiedText: undefined }), copiedMs);
    },
  };
};
