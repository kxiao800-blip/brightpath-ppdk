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

/** Preset avatar identifiers (validated on student profile writes, T2.3). */
export const PRESET_AVATAR_IDS: readonly string[] = Object.keys(AVATARS);

export function isPresetAvatar(avatar: string): boolean {
  return Object.hasOwn(AVATARS, avatar);
}
