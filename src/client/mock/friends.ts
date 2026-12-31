import type { Profile } from "~/modules/rooms/domain/profile";

export type Friend = Profile & {
  id: string;
};

export const Me: Friend = { id: "me", name: "Irene", emoji: "🦉" };

const Profiles: Profile[] = [
  { name: "Tom", emoji: "🦊" },
  { name: "João", emoji: "🐢" },
  { name: "Marisol Fernández", emoji: "🦩" },
  { name: "Yuki", emoji: "🐙" },
  { name: "Conceição", emoji: "🦜" },
  { name: "Max", emoji: "🐻" },
  { name: "Aïcha", emoji: "🦋" },
];

export const Replies = ["Boa!", "I know this one", "Acho que é aqui 🤔"];

export function createFriends(count: number): Friend[] {
  const laps = Math.ceil(count / Profiles.length);
  const friends = Array.from({ length: laps }, (_, lap) =>
    Profiles.map(({ name, emoji }, index) => ({
      id: `friend-${lap * Profiles.length + index}`,
      name: lap === 0 ? name : `${name} ${lap + 1}`,
      emoji,
    })),
  );
  return friends.flat().slice(0, count);
}
