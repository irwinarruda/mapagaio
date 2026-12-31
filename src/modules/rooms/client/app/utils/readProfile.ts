import { Profile } from "~/modules/rooms/domain/profile";

export function readProfile(draft: { nameDraft: string; emojiDraft?: string }) {
  const { nameDraft, emojiDraft } = draft;
  const parsed = Profile.safeParse({ name: nameDraft, emoji: emojiDraft });
  return parsed.success ? parsed.data : undefined;
}
