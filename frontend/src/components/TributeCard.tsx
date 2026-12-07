import type { Tribute } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { TributeContent } from "@/components/TributeContent";

export function TributeCard({ tribute }: { tribute: Tribute }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-cream-50 p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {tribute.name && (
            <p className="break-words font-medium text-maroon-800">
              Tribute from {tribute.name}
            </p>
          )}
          {tribute.relationship && (
            <p className="text-sm text-stone-500">{tribute.relationship}</p>
          )}
          {tribute.location && (
            <p className="text-sm text-stone-500">📍 {tribute.location}</p>
          )}
        </div>
        <time className="shrink-0 text-xs text-stone-400">
          {formatDate(tribute.createdAt)}
        </time>
      </div>
      <TributeContent content={tribute.message} />
    </div>
  );
}
