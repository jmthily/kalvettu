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

function supportsFileShare(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }
  try {
    return navigator.canShare({
      files: [new File([new Uint8Array(1)], "photo.jpg", { type: "image/jpeg" })],
    });
  } catch {
    return false;
  }
}

const fileCache = new Map<string, File>();

async function fetchImageFiles(urls: string[]): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < urls.length; i++) {
    const rawUrl = urls[i];
    const cached = fileCache.get(rawUrl);
    if (cached) {
      files.push(cached);
      continue;
    }
    try {
      // Proxy S3/CloudFront signed URLs through our same-origin route to avoid S3 GET CORS blocks.
      const fetchUrl = /^https?:\/\//i.test(rawUrl)
        ? `/api/event-photo?url=${encodeURIComponent(rawUrl)}`
        : rawUrl;
      const res = await fetch(fetchUrl);
      if (!res.ok) continue;
      const blob = await res.blob();
      const mime = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
      const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("gif") ? "gif" : "jpg";
      const file = new File([blob], `event-photo-${i + 1}.${ext}`, { type: mime });
      fileCache.set(rawUrl, file);
      files.push(file);
    } catch {
      // Skip any photo that fails to load
    }
  }
  return files;
}

function triggerFileDownload(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Shares an event invitation to WhatsApp.
 *
 * - Mobile (iOS Safari / Android Chrome): fetches the photo(s) via our same-origin
 *   `/api/event-photo` proxy (avoiding S3 CORS blocks) and calls `navigator.share({ title, text, files })`
 *   so the actual image file(s) and invite text are attached directly when picking WhatsApp.
 * - Desktop (WhatsApp Web / Desktop): opens WhatsApp synchronously inside the click gesture
 *   so popup blockers never block it, and downloads the event photo(s) via our same-origin
 *   proxy so you can drop them directly into the WhatsApp chat.
 */
export async function shareEventOnWhatsApp(
  opts: EventWhatsAppOptions & {
    photoUrls?: string[];
    attachImages?: boolean;
  }
): Promise<{ mode: "native-files" | "wa-link" | "cancelled"; note?: string }> {
  const text = buildEventWhatsAppText(opts);
  const url = buildEventWhatsAppShare(opts);
  const wantImages = Boolean(opts.attachImages && opts.photoUrls && opts.photoUrls.length > 0);

  if (!wantImages) {
    window.open(url, "_blank", "noopener,noreferrer");
    return { mode: "wa-link" };
  }

  // Mobile / browsers supporting Web Share API with files:
  if (supportsFileShare()) {
    const files = await fetchImageFiles(opts.photoUrls!);
    if (files.length > 0) {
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
        // Some mobile browsers reject combining text + files — try files only as fallback
        try {
          await navigator.share({ files });
          return { mode: "native-files" };
        } catch (err2) {
          if (err2 instanceof Error && err2.name === "AbortError") {
            return { mode: "cancelled" };
          }
        }
      }
    }
    window.location.href = url;
    return {
      mode: "wa-link",
      note: "Opened WhatsApp with the invite message.",
    };
  }

  // Desktop browsers: open WhatsApp synchronously so popup blockers never block it,
  // and download the photo(s) via our same-origin proxy so they can be dropped into WhatsApp.
  const popup = window.open(url, "_blank", "noopener,noreferrer");
  if (!popup) {
    window.location.href = url;
  }

  const files = await fetchImageFiles(opts.photoUrls!);
  if (files.length > 0) {
    files.forEach(triggerFileDownload);
    return {
      mode: "wa-link",
      note:
        files.length === 1
          ? "WhatsApp opened and the event photo was downloaded — drag it into the WhatsApp chat to attach it."
          : `WhatsApp opened and ${files.length} event photos were downloaded — drag them into the WhatsApp chat to attach them.`,
    };
  }

  return {
    mode: "wa-link",
    note: "Opened WhatsApp with the invite message & RSVP link.",
  };
}
