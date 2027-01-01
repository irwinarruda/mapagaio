import { z } from "zod/mini";
import { Profile } from "~/modules/rooms/domain/profile";
import type { IPlayerGateway, SavedPlayer } from "./IPlayerGateway";

const StorageKey = "mapagaio-player";

const Saved = z.object({
  profile: z.catch(z.optional(Profile), undefined),
  isMuted: z.catch(z.boolean(), false),
  volume: z.catch(z.number().check(z.minimum(1), z.maximum(100)), 100),
  hasSoundEffects: z.catch(z.boolean(), true),
  lastRoomCode: z.catch(z.optional(z.string()), undefined),
  soloBest: z.catch(z.number().check(z.minimum(0), z.maximum(1)), 0),
});

export class StoragePlayerGateway implements IPlayerGateway {
  load(): SavedPlayer {
    try {
      const saved = localStorage.getItem(StorageKey) ?? "";
      return Saved.parse(JSON.parse(saved));
    } catch {
      return Saved.parse({});
    }
  }

  save(player: SavedPlayer) {
    try {
      localStorage.setItem(StorageKey, JSON.stringify(player));
    } catch {}
  }
}
