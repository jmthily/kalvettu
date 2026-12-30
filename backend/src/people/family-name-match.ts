/** Normalise a person or memorial name for matching across English and Tamil. */
export function normalizeFamilyName(value?: string | null): string {
  return (value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function familyNamesMatch(
  query?: string | null,
  candidate?: string | null,
): 'exact' | 'partial' | null {
  const q = normalizeFamilyName(query);
  const c = normalizeFamilyName(candidate);
  if (!q || !c) return null;
  if (q === c) return 'exact';
  if (q.length >= 3 && c.length >= 3 && (c.includes(q) || q.includes(c))) {
    return 'partial';
  }
  const qTokens = q.split(' ').filter((token) => token.length > 1);
  const cTokens = new Set(c.split(' ').filter((token) => token.length > 1));
  const overlap = qTokens.filter((token) => cTokens.has(token));
  if (overlap.length >= 2) return 'partial';
  if (overlap.length === 1 && overlap[0].length >= 5) return 'partial';
  return null;
}

export function bestFamilyNameMatch(
  queries: Array<string | null | undefined>,
  candidates: Array<string | null | undefined>,
): 'exact' | 'partial' | null {
  let best: 'exact' | 'partial' | null = null;
  for (const query of queries) {
    for (const candidate of candidates) {
      const match = familyNamesMatch(query, candidate);
      if (match === 'exact') return 'exact';
      if (match === 'partial') best = 'partial';
    }
  }
  return best;
}
