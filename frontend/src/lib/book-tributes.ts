import type { Tribute } from "@/lib/types";

/** Order approved tributes for the online / print Kalvettu book. */
export function orderBookTributes(
  tributes: Tribute[],
  mode?: "all" | "selected" | null,
  selectedIds?: string[] | null
): Tribute[] {
  const approved = tributes.filter((t) => t.approved);
  const bySort = [...approved].sort((a, b) => {
    const ao = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.createdAt.localeCompare(b.createdAt);
  });

  if ((mode ?? "all") !== "selected") return bySort;

  const ids = selectedIds ?? [];
  if (ids.length === 0) return [];

  const map = new Map(bySort.map((t) => [t.tributeId, t]));
  const ordered: Tribute[] = [];
  for (const id of ids) {
    const t = map.get(id);
    if (t) ordered.push(t);
  }
  return ordered;
}
