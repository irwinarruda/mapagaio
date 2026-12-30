import type { Profile } from "~/modules/rooms/domain/profile";

export interface Friend extends Profile {
  id: string;
}

export const me: Friend = { id: "me", name: "Irene", emoji: "🦉" };

const profiles: Profile[] = [
  { name: "Tom", emoji: "🦊" },
  { name: "João", emoji: "🐢" },
  { name: "Marisol Fernández", emoji: "🦩" },
  { name: "Yuki", emoji: "🐙" },
  { name: "Conceição", emoji: "🦜" },
  { name: "Max", emoji: "🐻" },
  { name: "Aïcha", emoji: "🦋" },
];

export const replies = ["Boa!", "I know this one", "Acho que é aqui 🤔"];

export function createFriends(count: number): Friend[] {
  const laps = Math.ceil(count / profiles.length);
  const friends = Array.from({ length: laps }, (_, lap) =>
    profiles.map(({ name, emoji }, index) => ({
      id: `friend-${lap * profiles.length + index}`,
      name: lap === 0 ? name : `${name} ${lap + 1}`,
      emoji,
    })),
  );
  return friends.flat().slice(0, count);
}
