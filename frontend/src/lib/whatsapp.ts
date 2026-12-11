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
    // Most desktop browsers require image/png for ClipboardItem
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
 * When `attachImages` is true and `photoUrls` are provided:
 * 1. On mobile / browsers supporting Web Share with files, opens the native share sheet
 *    (pick WhatsApp) with the actual image files attached alongside the invite text.
 * 2. On desktop browsers where `wa.me` cannot auto-attach binary files, copies the event
 *    image to the clipboard (or downloads it) so the user can press Cmd+V / Ctrl+V right
 *    inside WhatsApp Web, and opens WhatsApp with the invite text & RSVP link.
 */
export async function shareEventOnWhatsApp(
  opts: EventWhatsAppOptions & {
    photoUrls?: string[];
    attachImages?: boolean;
  }
): Promise<{ mode: "native-files" | "wa-link" | "cancelled"; note?: string }> {
  const text = buildEventWhatsAppText(opts);
  const wantImages = Boolean(opts.attachImages && opts.photoUrls && opts.photoUrls.length > 0);
  const files = wantImages ? await fetchImageFiles(opts.photoUrls!) : [];

  if (
    wantImages &&
    files.length > 0 &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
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
      // Fall through to desktop WhatsApp Web flow
    }
  }

  let desktopNote: string | undefined;
  if (wantImages) {
    if (files.length > 0) {
      const copied = await copyImageToClipboard(files[0]);
      if (copied) {
        desktopNote =
          "Event photo copied to your clipboard — press Cmd+V / Ctrl+V inside WhatsApp to attach it with the message.";
      } else {
        files.forEach(triggerFileDownload);
        desktopNote =
          "Event photo downloaded — drag it into WhatsApp to attach it with the message.";
      }
    } else {
      desktopNote =
        "Opened WhatsApp with the invite link (WhatsApp Web cannot auto-attach remote images from desktop).";
    }
  }

  const url = buildEventWhatsAppShare(opts);
  window.open(url, "_blank", "noopener,noreferrer");
  return {
    mode: "wa-link",
    note: desktopNote,
  };
}
