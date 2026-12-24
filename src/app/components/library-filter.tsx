import { useState } from "react";
import { LEARNING_CATEGORIES } from "@/lib/learning-category";
import { areaOf } from "./category";

export function useLibraryFilter<T extends { titleEn: string; category: string }>(library: T[], reset?: () => void) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const matches = library.filter(item =>
    (!area || areaOf(item) === area) && item.titleEn.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const controls = (
    <div className="flex flex-wrap items-center gap-3">
      <input type="search" className="bp-field flex-1 basis-48" placeholder="Search activities"
        aria-label="Search activities" value={query} onChange={event => { setQuery(event.target.value); reset?.(); }} />
      <select className="bp-field flex-1 basis-48" aria-label="Filter learning area" value={area}
        onChange={event => { setArea(event.target.value); reset?.(); }}>
        <option value="">All learning areas</option>
        {Object.entries(LEARNING_CATEGORIES).map(([key, entry]) => (
          <option key={key} value={key}>{entry.label}</option>
        ))}
      </select>
      <span role="status" className="text-sm text-soft">{matches.length} of {library.length} activities</span>
    </div>
  );
  return { matches, controls };
}
