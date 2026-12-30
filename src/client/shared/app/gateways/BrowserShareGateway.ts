import type { IShareGateway, Shared } from "./IShareGateway";

export class BrowserShareGateway implements IShareGateway {
  canShare() {
    return "share" in navigator && matchMedia("(pointer: coarse)").matches;
  }

  share(content: Shared) {
    return navigator.share(content);
  }

  copy(text: string) {
    return navigator.clipboard.writeText(text);
  }
}
