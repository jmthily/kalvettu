export interface EventWhatsAppOptions {
  memorialName: string;
  title: string;
  date: string;
  location?: string;
  rsvpUrl: string;
}

export function buildEventWhatsAppText(opts: EventWhatsAppOptions): string {
  const lines = [
    `You are invited to ${opts.title}`,
    `In memory of ${opts.memorialName}`,
    `Date: ${opts.date}`,
  ];
  if (opts.location) lines.push(`Location: ${opts.location}`);
  lines.push(`RSVP: ${opts.rsvpUrl}`);
  return lines.join("\n");
}

export function buildEventWhatsAppShare(opts: EventWhatsAppOptions): string {
  return `https://wa.me/?text=${encodeURIComponent(buildEventWhatsAppText(opts))}`;
}

async function fetchImageFiles(urls: string[]): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < urls.length; i++) {
    try {
      const res = await fetch(urls[i]);
      if (!res.ok) continue;
      const blob = await res.blob();
      const mime = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
      const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("gif") ? "gif" : "jpg";
      files.push(new File([blob], `event-photo-${i + 1}.${ext}`, { type: mime }));
    } catch {
      // Skip any photo that fails CORS or network fetch
    }
  }
  return files;
}

/**
 * Shares an event invitation to WhatsApp.
 * When `attachImages` is true and `photoUrls` are provided:
 * - On mobile / browsers supporting Web Share with files, opens the native share sheet
 *   (pick WhatsApp) with the actual image files attached alongside the invite text.
 * - On desktop browsers where `wa.me` cannot auto-attach binary files, opens WhatsApp
 *   with the invite text and returns a helpful note.
 */
export async function shareEventOnWhatsApp(
  opts: EventWhatsAppOptions & {
    photoUrls?: string[];
    attachImages?: boolean;
  }
): Promise<{ mode: "native-files" | "wa-link" | "cancelled"; note?: string }> {
  const text = buildEventWhatsAppText(opts);
  const wantImages = Boolean(opts.attachImages && opts.photoUrls && opts.photoUrls.length > 0);

  if (wantImages && typeof navigator !== "undefined" && typeof navigator.share === "function") {
    const files = await fetchImageFiles(opts.photoUrls!);
    if (
      files.length > 0 &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files })
    ) {
      try {
        await navigator.share({
          title: opts.title,
          text,
          files,
        });
        return { mode: "native-files" };
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return { mode: "cancelled" };
        }
        // Fall through to wa.me link
      }
    }
  }

  const url = buildEventWhatsAppShare(opts);
  window.open(url, "_blank", "noopener,noreferrer");
  return {
    mode: "wa-link",
    note: wantImages
      ? "Opened WhatsApp with the invite text. Your browser does not support auto-attaching image files to WhatsApp Web — attach the event photo(s) from your device or share from a mobile browser to auto-attach."
      : undefined,
  };
}
