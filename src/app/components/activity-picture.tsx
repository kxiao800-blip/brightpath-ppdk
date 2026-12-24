import Image from "next/image";
import type { LearningCategory } from "@/lib/entities";
import { CATEGORY_STYLE } from "./category";
import { COLORS } from "@/engines/color-match";
import { Icon } from "./icons";
import Swatch from "./swatch";

/** Cover picture of an activity, or a drawing of what it is about. */
export default function ActivityPicture({
  src,
  area,
  engineType,
  className = "",
}: {
  src: string | null;
  engineType?: string;
  area: LearningCategory;
  className?: string;
}) {
  const style = CATEGORY_STYLE[area];
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-3xl ${style.wash} ${style.text} ${className}`}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          width={160}
          height={160}
          unoptimized
          className="h-full w-full object-contain p-2 mix-blend-multiply"
        />
      ) : engineType === "COLOR_MATCH" ? (
        <span className="flex h-2/5 items-center justify-center">
          <Swatch swatch={COLORS.red} className="h-full" />
          <Swatch swatch={COLORS.yellow} className="-ml-2 h-full" />
          <Swatch swatch={COLORS.blue} className="-ml-2 h-full" />
        </span>
      ) : (
        <Icon name={engineType === "LISTEN_PICK" ? "speaker" : area} className="h-1/2 w-1/2" />
      )}
    </span>
  );
}
