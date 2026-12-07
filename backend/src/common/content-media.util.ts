const S3_SRC_PREFIX = 's3:';

function escapeHtmlAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** Replace s3:fileKey sources with fresh signed read URLs (HTML-safe). */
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
    // Escape & so browsers/DOM parsers do not truncate signed query strings.
    resolved = resolved.replaceAll(
      `src="s3:${key}"`,
      `src="${escapeHtmlAttr(readUrl)}"`,
    );
  }
  return resolved;
}

/** Strip HTML tags for plain-text validation. */
export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function keyFromSignedUrl(src: string): string | null {
  if (src.startsWith(S3_SRC_PREFIX)) {
    return src.slice(S3_SRC_PREFIX.length);
  }
  try {
    const url = new URL(src.replace(/&amp;/gi, '&'));
    const path = url.pathname.replace(/^\//, '');
    // Virtual-hosted: /profiles/...
    if (path.startsWith('profiles/')) return path;
    // Path-style: /bucket/profiles/...
    const profilesIdx = path.indexOf('profiles/');
    if (profilesIdx >= 0) return path.slice(profilesIdx);
  } catch {
    return null;
  }
  return null;
}

/** Convert signed S3 URLs back to s3:key storage format. */
export function normalizeTributeHtmlForStorage(html: string): string {
  return html.replace(/src="([^"]+)"/g, (match, src: string) => {
    const key = keyFromSignedUrl(src);
    if (!key) return match;
    return `src="${S3_SRC_PREFIX}${key}"`;
  });
}

export { S3_SRC_PREFIX };
