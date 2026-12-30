import { container } from "~/client/shared/container";
import type { ServiceCreator } from "~/client/shared/stores/app";
import type {
  SavedPlayer,
  Sound,
} from "~/modules/rooms/client/app/gateways/IPlayerGateway";
import { pickEmoji } from "~/modules/rooms/client/app/utils/emojis";
import { Profile } from "~/modules/rooms/domain/profile";

export interface PlayerService {
  profile?: Profile;
  isMuted: boolean;
  volume: number;
  lastRoomCode?: string;
  soloBest: number;
  nameDraft: string;
  emojiDraft?: string;
  nameRequests: number;
  loadPlayer: () => void;
  writeName: (name: string) => void;
  chooseEmoji: (emoji: string) => void;
  confirmProfile: (fallbackName?: string) => Profile | undefined;
  saveProfile: (profile: Profile) => void;
  saveSound: (sound: Sound) => void;
  rememberRoom: (code?: string) => void;
  saveSoloResult: (share: number) => void;
}

export const createPlayerService: ServiceCreator<PlayerService> = (
  set,
  get,
) => {
  function savePlayer(change: Partial<SavedPlayer>) {
    const { profile, isMuted, volume, lastRoomCode, soloBest } = {
      ...get(),
      ...change,
    };
    const player = { profile, isMuted, volume, lastRoomCode, soloBest };
    container.get("IPlayerGateway").save(player);
    set(player);
  }
  return {
    profile: undefined,
    isMuted: false,
    volume: 100,
    lastRoomCode: undefined,
    soloBest: 0,
    nameDraft: "",
    emojiDraft: undefined,
    nameRequests: 0,

    loadPlayer() {
      const saved = container.get("IPlayerGateway").load();
      const { nameDraft, emojiDraft } = get();
      set({
        ...saved,
        nameDraft: nameDraft || (saved.profile?.name ?? ""),
        emojiDraft: emojiDraft ?? saved.profile?.emoji ?? pickEmoji(),
        nameRequests: 0,
      });
    },

    writeName: (nameDraft) => set({ nameDraft, nameRequests: 0 }),

    chooseEmoji: (emojiDraft) => set({ emojiDraft }),

    confirmProfile(fallbackName) {
      const profile = readProfile(get());
      if (profile) {
        get().saveProfile(profile);
        return profile;
      }
      const emoji = get().emojiDraft ?? pickEmoji();
      if (fallbackName) return { name: fallbackName, emoji };
      set({ nameRequests: get().nameRequests + 1 });
      return undefined;
    },

    saveProfile(profile) {
      savePlayer({ profile });
      set({ nameDraft: profile.name, emojiDraft: profile.emoji });
    },

    saveSound: (sound) => savePlayer(sound),
    rememberRoom(lastRoomCode) {
      if (get().lastRoomCode !== lastRoomCode) savePlayer({ lastRoomCode });
    },
    saveSoloResult(share) {
      if (share > get().soloBest) savePlayer({ soloBest: share });
    },
  };
};

export function readProfile({
  nameDraft,
  emojiDraft,
}: Pick<PlayerService, "nameDraft" | "emojiDraft">) {
  const parsed = Profile.safeParse({ name: nameDraft, emoji: emojiDraft });
  return parsed.success ? parsed.data : undefined;
}
