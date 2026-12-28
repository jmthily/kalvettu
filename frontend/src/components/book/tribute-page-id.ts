/** Single-page tribute ids used to omit -p1; keep the reader on that first leaf. */
export function tributePageIdAlias(keepId: string, nextId: string): boolean {
  const unsuffixed = /^tribute-(?!shared-)(.+)$/.exec(keepId);
  if (unsuffixed && !/-p\d+$/.test(keepId)) {
    return nextId === `tribute-${unsuffixed[1]}-p1`;
  }
  const firstPart = /^tribute-(?!shared-)(.+)-p1$/.exec(keepId);
  if (firstPart) {
    return nextId === `tribute-${firstPart[1]}`;
  }
  return false;
}
