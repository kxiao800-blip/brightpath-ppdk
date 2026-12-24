import { categoryFor, isLearningCategory, LEARNING_CATEGORIES } from "@/lib/learning-category";
import type { EngineType, LearningCategory } from "@/lib/entities";
import { Icon } from "./icons";

/** Tailwind needs the full class names to be written out. */
export const CATEGORY_STYLE: Record<LearningCategory, { text: string; wash: string }> = {
  LITERACY: { text: "text-literacy", wash: "bg-literacy-wash" },
  NUMERACY: { text: "text-numeracy", wash: "bg-numeracy-wash" },
  COGNITIVE: { text: "text-cognitive", wash: "bg-cognitive-wash" },
  COMMUNICATION: { text: "text-communication", wash: "bg-communication-wash" },
  LIVING_SKILLS: { text: "text-living", wash: "bg-living-wash" },
};

/** Lists saved on a tablet before learning areas existed carry none. */
export function areaOf(item: { category?: string; engineType?: string }): LearningCategory {
  if (item.category && isLearningCategory(item.category)) return item.category;
  return categoryFor(item.engineType as EngineType) ?? "COGNITIVE";
}

export function CategoryTag({ area }: { area: LearningCategory }) {
  const style = CATEGORY_STYLE[area];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-sm font-medium ${style.wash} ${style.text}`}
    >
      <Icon name={area} className="h-4 w-4" />
      {LEARNING_CATEGORIES[area].label}
    </span>
  );
}
