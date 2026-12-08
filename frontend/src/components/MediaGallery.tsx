import type { MediaItem } from "@/lib/types";

export function MediaGallery({ items }: { items: MediaItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.mediaId}
          className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm"
        >
          {item.mediaType === "photo" && item.fileUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.fileUrl}
              alt={item.caption || "Photo"}
              className="aspect-square w-full object-cover"
            />
          ) : item.mediaType === "video" && item.fileUrl ? (
            <video
              src={item.fileUrl}
              controls
              playsInline
              className="aspect-video w-full bg-black object-contain"
            />
          ) : item.mediaType === "audio" && item.fileUrl ? (
            <div className="flex aspect-video w-full items-center justify-center bg-cream-100 p-3 sm:p-4">
              <audio src={item.fileUrl} controls className="w-full max-w-full" />
            </div>
          ) : null}
          {item.caption && (
            <div className="p-3">
              <p className="break-words text-sm text-stone-700">{item.caption}</p>
            </div>
          )}
          {item.mediaType === "audio" && !item.caption && (
            <div className="p-3">
              <p className="text-sm text-stone-500">Voice recording</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
