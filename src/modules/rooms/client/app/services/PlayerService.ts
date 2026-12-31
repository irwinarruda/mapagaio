import { container } from "~/client/shared/container";
import type {
  AppServices,
  ServiceCreator,
  SetOwn,
} from "~/client/shared/stores/app";
import type {
  SavedPlayer,
  Sound,
} from "~/modules/rooms/client/app/gateways/IPlayerGateway";
import { pickEmoji } from "~/modules/rooms/client/app/utils/emojis";
import { readProfile } from "~/modules/rooms/client/app/utils/readProfile";
import type { Profile } from "~/modules/rooms/domain/profile";

export type PlayerService = {
  profile?: Profile;
  isMuted: boolean;
  volume: number;
  lastRoomCode?: string;
  soloBest: number;
  nameDraft: string;
  emojiDraft?: string;
  nameRequests: number;
  loadPlayer(): void;
  writeName(name: string): void;
  chooseEmoji(emoji: string): void;
  confirmProfile(fallbackName?: string): Profile | undefined;
  saveProfile(profile: Profile): void;
  saveSound(sound: Sound): void;
  rememberRoom(code?: string): void;
  saveSoloResult(share: number): void;
};

export const createPlayerService: ServiceCreator<PlayerService> = (
  set,
  get,
) => ({
  profile: undefined,
  isMuted: false,
  volume: 100,
  lastRoomCode: undefined,
  soloBest: 0,
  nameDraft: "",
  emojiDraft: undefined,
  nameRequests: 0,
  loadPlayer() {
    const playerGateway = container.get("IPlayerGateway");
    const saved = playerGateway.load();
    const { nameDraft, emojiDraft } = get();
    set({
      ...saved,
      nameDraft: nameDraft || (saved.profile?.name ?? ""),
      emojiDraft: emojiDraft ?? saved.profile?.emoji ?? pickEmoji(),
      nameRequests: 0,
    });
  },
  writeName(nameDraft) {
    set({ nameDraft, nameRequests: 0 });
  },
  chooseEmoji(emojiDraft) {
    set({ emojiDraft });
  },
  confirmProfile(fallbackName) {
    const { nameDraft, emojiDraft, nameRequests, saveProfile } = get();
    const profile = readProfile({ nameDraft, emojiDraft });
    if (profile) {
      saveProfile(profile);
      return profile;
    }
    if (fallbackName) {
      return { name: fallbackName, emoji: emojiDraft ?? pickEmoji() };
    }
    set({ nameRequests: nameRequests + 1 });
    return undefined;
  },
  saveProfile(profile) {
    _savePlayer(set, get, { profile });
    set({ nameDraft: profile.name, emojiDraft: profile.emoji });
  },
  saveSound(sound) {
    _savePlayer(set, get, sound);
  },
  rememberRoom(code) {
    const { lastRoomCode } = get();
    if (lastRoomCode !== code) _savePlayer(set, get, { lastRoomCode: code });
  },
  saveSoloResult(share) {
    const { soloBest } = get();
    if (share > soloBest) _savePlayer(set, get, { soloBest: share });
  },
});

function _savePlayer(
  set: SetOwn<PlayerService>,
  get: () => AppServices,
  change: Partial<SavedPlayer>,
) {
  const { profile, isMuted, volume, lastRoomCode, soloBest } = {
    ...get(),
    ...change,
  };
  const player = { profile, isMuted, volume, lastRoomCode, soloBest };
  const playerGateway = container.get("IPlayerGateway");
  playerGateway.save(player);
  set(player);
}
