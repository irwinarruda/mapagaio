import { z } from "zod/mini";
import { Locale, Theme } from "~/shared/domain/prefs";

export const PrefsDTO = z.object({
  locale: z.enum(Locale),
  theme: z.enum(Theme),
});
export type PrefsDTO = z.infer<typeof PrefsDTO>;
