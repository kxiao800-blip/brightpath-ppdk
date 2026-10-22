/**
 * Preset avatar identifiers -> emoji rendering (T1.4 replaces these with
 * drawn SVG assets; identifiers come from the Student.avatar column).
 */
const AVATARS: Record<string, string> = {
  cat: "🐱",
  fox: "🦊",
  panda: "🐼",
  bunny: "🐰",
  lion: "🦁",
  owl: "🦉",
  frog: "🐸",
  koala: "🐨",
};

export function avatarEmoji(avatar: string): string {
  return AVATARS[avatar] ?? "⭐";
}
