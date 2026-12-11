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

async function fetchImageFiles(urls: string[]): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < urls.length; i++) {
    try {
      const res = await fetch(urls[i], { mode: "cors" });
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

async function copyImageToClipboard(file: File): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }
  try {
    let pngBlob: Blob = file;
    if (file.type !== "image/png" && typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        const converted = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/png")
        );
        if (converted) pngBlob = converted;
      }
      bmp.close();
    }
    await navigator.clipboard.write([new ClipboardItem({ [pngBlob.type]: pngBlob })]);
    return true;
  } catch {
    return false;
  }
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
 * IMPORTANT: Browsers block `window.open()` if called after an `await` (popup blocker).
 * So on desktop (where `navigator.canShare({ files })` is false), we open WhatsApp
 * synchronously during the click gesture, and copy/download the photo(s) alongside it.
 * On mobile (where `navigator.canShare({ files })` is true), we share the actual files
 * via the native share sheet and fall back to navigating directly if needed.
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

  // Fast path: no image attachment requested -> open WhatsApp synchronously.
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
        // Fallback if gesture expired or share failed: open WhatsApp directly
        window.location.href = url;
        return {
          mode: "wa-link",
          note: "Opened WhatsApp with the invite message.",
        };
      }
    }
    // Photos couldn't be fetched (e.g. CORS) -> still open WhatsApp immediately
    window.location.href = url;
    return {
      mode: "wa-link",
      note: "Opened WhatsApp with the invite message.",
    };
  }

  // Desktop browsers: open WhatsApp SYNCHRONOUSLY before any await so popup blockers never block it!
  const popup = window.open(url, "_blank", "noopener,noreferrer");
  if (!popup) {
    window.location.href = url;
  }

  const files = await fetchImageFiles(opts.photoUrls!);
  let desktopNote: string | undefined;
  if (files.length > 0) {
    const copied = await copyImageToClipboard(files[0]);
    if (copied) {
      desktopNote =
        "WhatsApp opened & event photo copied to clipboard — press Cmd+V / Ctrl+V in WhatsApp to attach it.";
    } else {
      files.forEach(triggerFileDownload);
      desktopNote =
        "WhatsApp opened & event photo downloaded — drag it into WhatsApp to attach it.";
    }
  } else {
    desktopNote =
      "Opened WhatsApp with the invite message & RSVP link.";
  }

  return {
    mode: "wa-link",
    note: desktopNote,
  };
}
