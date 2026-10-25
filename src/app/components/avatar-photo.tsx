import { avatarEmoji } from "@/lib/avatar";

/**
 * Renders a profile photo when the profile has one, otherwise the preset
 * emoji avatar. Parents decide the frame (size, radius, ring); this component
 * only swaps the content so every surface stays consistent.
 */
export default function AvatarPhoto({
  avatar,
  photoUrl,
  photoClassName = "h-full w-full object-cover",
  emojiClassName = "",
}: {
  avatar: string;
  photoUrl?: string | null;
  photoClassName?: string;
  emojiClassName?: string;
}) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl} alt="" className={photoClassName} />;
  }
  return (
    <span aria-hidden className={emojiClassName}>
      {avatarEmoji(avatar)}
    </span>
  );
}
