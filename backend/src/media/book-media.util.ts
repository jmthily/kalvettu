const MEDIA_UUID =
  /media:([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/g;
const UUID =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export type PublishedBookMediaSource = {
  bookCoverMediaId?: string | null;
  bookCoverBottomMediaId?: string | null;
  bookConfig?: unknown;
};

function addUuid(value: unknown, ids: Set<string>) {
  if (typeof value === 'string' && UUID.test(value.trim())) {
    ids.add(value.trim());
  }
}

function collectFromValue(value: unknown, ids: Set<string>) {
  if (!value) return;
  if (typeof value === 'string') {
    if (value.startsWith('media:')) {
      addUuid(value.slice('media:'.length), ids);
    }
    for (const match of value.matchAll(MEDIA_UUID)) {
      ids.add(match[1]);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectFromValue(item, ids);
    return;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    addUuid(record.imageMediaId, ids);
    if (Array.isArray(record.imageMediaIds)) {
      for (const id of record.imageMediaIds) addUuid(id, ids);
    }
    for (const nested of Object.values(record)) {
      collectFromValue(nested, ids);
    }
  }
}

/** Media IDs needed to render the published Kalvettu book and death notice. */
export function collectPublishedBookMediaIds(
  profile: PublishedBookMediaSource,
): Set<string> {
  const ids = new Set<string>();
  addUuid(profile.bookCoverMediaId, ids);
  addUuid(profile.bookCoverBottomMediaId, ids);
  collectFromValue(profile.bookConfig, ids);
  return ids;
}
