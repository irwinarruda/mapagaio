import { useEffect } from "react";
import { useDictionary } from "./useDictionary";

export function usePageTitle(title?: string) {
  const { meta } = useDictionary();
  const shown = title ? `${title} · Mapagaio` : meta.title;

  useEffect(() => {
    document.title = shown;
  }, [shown]);
}
