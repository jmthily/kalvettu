/**
 * Events stay invite-only for now: hide from the public memorial page / book /
 * nav. Direct RSVP links (`/memorial/.../events/.../rsvp`) still work for
 * people who received an invite (e.g. WhatsApp). Set true to show publicly again.
 */
export const SHOW_EVENTS_ON_PUBLIC_MEMORIAL = false;

/** Shared section keys for classic + book memorial layouts. */
export const MEMORIAL_SECTION_KEYS = [
  "videos",
  "bio",
  "family",
  "media",
  "events",
  "tributes",
  "care",
  "share",
] as const;

export type MemorialSectionKey = (typeof MEMORIAL_SECTION_KEYS)[number];

export const MEMORIAL_SECTION_LABELS: Record<MemorialSectionKey, string> = {
  videos: "Funeral live stream & videos",
  bio: "Biography",
  family: "Family tree",
  media: "Media",
  events: "Events & RSVP",
  tributes: "Tributes & memories",
  care: "Care & remembrance",
  share: "Share a memory (CTA)",
};

export const DEFAULT_MEMORIAL_SECTION_ORDER: MemorialSectionKey[] = [
  ...MEMORIAL_SECTION_KEYS,
];

export const DEFAULT_MEMORIAL_SECTION_EXPANDED: Record<
  MemorialSectionKey,
  boolean
> = {
  videos: true,
  bio: true,
  family: true,
  media: true,
  events: true,
  tributes: true,
  care: true,
  share: true,
};

export function normalizeSectionExpanded(
  raw?: Partial<Record<string, boolean>> | null
): Record<MemorialSectionKey, boolean> {
  const result: Record<MemorialSectionKey, boolean> = {
    ...DEFAULT_MEMORIAL_SECTION_EXPANDED,
  };
  if (!raw) return result;
  for (const key of MEMORIAL_SECTION_KEYS) {
    if (typeof raw[key] === "boolean") {
      result[key] = raw[key] as boolean;
    }
  }
  return result;
}

export function normalizeSectionOrder(
  raw?: string[] | null
): MemorialSectionKey[] {
  const allowed = new Set<string>(MEMORIAL_SECTION_KEYS);
  const seen = new Set<string>();
  const ordered: MemorialSectionKey[] = [];

  for (const key of raw ?? []) {
    if (!allowed.has(key) || seen.has(key)) continue;
    seen.add(key);
    ordered.push(key as MemorialSectionKey);
  }

  for (const key of DEFAULT_MEMORIAL_SECTION_ORDER) {
    if (!seen.has(key)) ordered.push(key);
  }

  if (!SHOW_EVENTS_ON_PUBLIC_MEMORIAL) {
    return ordered.filter((key) => key !== "events");
  }

  return ordered;
}
