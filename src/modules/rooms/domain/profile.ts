import { z } from "zod/mini";

export const maxNameLength = 20;

export const Profile = z.object({
  name: z.string().check(z.trim(), z.minLength(1), z.maxLength(maxNameLength)),
  emoji: z.emoji().check(z.maxLength(16)),
});
export type Profile = z.infer<typeof Profile>;

export function isSameName(one: string, other: string) {
  const isDifferent = one
    .trim()
    .localeCompare(other.trim(), undefined, { sensitivity: "accent" });
  return isDifferent === 0;
}
