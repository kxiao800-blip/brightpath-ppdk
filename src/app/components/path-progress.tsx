import AvatarPhoto from "./avatar-photo";
import { Star } from "./icons";

/**
 * Progress a child can see without reading or counting: their own picture
 * walks over stepping stones towards a star, like the path in the valley.
 */
export default function PathProgress({
  done,
  total,
  avatar,
  photoUrl,
}: {
  /** Stones already behind the child, 0…total. */
  done: number;
  total: number;
  avatar: string;
  photoUrl?: string | null;
}) {
  const position = total === 0 ? 0 : (done / total) * 100;
  return (
    <div
      className="bp-path relative mx-7 h-16 flex-1"
      role="img"
      aria-label={`Question ${Math.min(done + 1, total)} of ${total}`}
    >
      <span className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 overflow-hidden rounded-full bg-sand">
        <span
          className="block h-full origin-left rounded-full bg-lake transition-transform duration-500 ease-out"
          style={{ transform: `scaleX(${position / 100})` }}
        />
      </span>
      {Array.from({ length: total }).map((_, index) => (
        <span
          key={index}
          className={`bp-stone absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 transition-colors duration-300 ${
            index < done ? "border-lake bg-white" : "border-sand bg-white"
          }`}
          style={{ left: `${(index / total) * 100}%` }}
        />
      ))}
      <Star on className="absolute right-0 top-1/2 h-12 w-12 -translate-y-1/2 translate-x-1/2" />
      <span
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-600 ease-out"
        style={{ left: `${position}%` }}
      >
        <span
          key={done}
          className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white text-3xl ring-4 ring-lake ${
            done > 0 ? "bp-hop" : ""
          }`}
        >
          <AvatarPhoto avatar={avatar} photoUrl={photoUrl} />
        </span>
      </span>
    </div>
  );
}
