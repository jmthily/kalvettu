const S3_SRC_PREFIX = 's3:';

/** Replace s3:fileKey image sources with fresh signed read URLs. */
export async function resolveS3Content(
  html: string,
  getReadUrl: (key: string) => Promise<string>,
): Promise<string> {
  if (!html.includes(S3_SRC_PREFIX)) return html;

  const matches = [...html.matchAll(/src="s3:([^"]+)"/g)];
  let resolved = html;
  for (const match of matches) {
    const key = match[1];
    const readUrl = await getReadUrl(key);
    resolved = resolved.replace(`src="s3:${key}"`, `src="${readUrl}"`);
  }
  return resolved;
}

/** Strip HTML tags for plain-text validation. */
export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Convert signed S3 image URLs back to s3:key storage format. */
export function normalizeTributeHtmlForStorage(html: string): string {
  return html.replace(/src="([^"]+)"/g, (match, src: string) => {
    if (src.startsWith(S3_SRC_PREFIX)) return match;
    try {
      const url = new URL(src);
      const key = url.pathname.replace(/^\//, '');
      if (key.startsWith('profiles/')) {
        return `src="${S3_SRC_PREFIX}${key}"`;
      }
    } catch {
      // keep original src
    }
    return match;
  });
}

export { S3_SRC_PREFIX };
