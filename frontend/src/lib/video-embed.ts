export interface ParsedVideoLink {
  embedUrl: string | null;
  provider: "youtube" | "vimeo" | "external";
  watchUrl: string;
}

/**
 * Parses YouTube (watch, live, shorts, youtu.be, embed) and Vimeo URLs into
 * clean embeddable iframe URLs, while preserving the original watch URL.
 */
export function parseVideoUrl(raw: string): ParsedVideoLink {
  const watchUrl = raw.trim();
  try {
    const u = new URL(watchUrl);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      if (id) {
        return {
          embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(id)}`,
          provider: "youtube",
          watchUrl,
        };
      }
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      let id = u.searchParams.get("v");
      if (!id) {
        const parts = u.pathname.split("/").filter(Boolean);
        if (
          parts.length >= 2 &&
          (parts[0] === "live" || parts[0] === "embed" || parts[0] === "shorts")
        ) {
          id = parts[1];
        }
      }
      if (id) {
        return {
          embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(id)}`,
          provider: "youtube",
          watchUrl,
        };
      }
    }

    if (host === "vimeo.com") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      if (id && /^\d+$/.test(id)) {
        return {
          embedUrl: `https://player.vimeo.com/video/${id}`,
          provider: "vimeo",
          watchUrl,
        };
      }
    }
  } catch {
    // Fall through to external
  }

  return { embedUrl: null, provider: "external", watchUrl };
}
