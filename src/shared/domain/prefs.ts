export const Locale = { Portuguese: "pt-BR", English: "en" } as const;
export type Locale = ValueOf<typeof Locale>;

export const HomePaths = {
  [Locale.Portuguese]: "/",
  [Locale.English]: "/en",
} as const satisfies Record<Locale, string>;

export const Theme = {
  System: "system",
  Light: "light",
  Dark: "dark",
} as const;
export type Theme = ValueOf<typeof Theme>;
