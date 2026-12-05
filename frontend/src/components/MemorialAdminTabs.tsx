import Link from "next/link";

type TabKey = "edit" | "family" | "events" | "tributes" | "care" | "photos" | "history";

const tabs: { key: TabKey; label: string; path: (id: string) => string }[] = [
  { key: "edit", label: "Edit", path: (id) => `/dashboard/memorials/${id}/edit` },
  { key: "family", label: "Family", path: (id) => `/dashboard/memorials/${id}/family` },
  { key: "events", label: "Events", path: (id) => `/dashboard/memorials/${id}/events` },
  { key: "tributes", label: "Tributes", path: (id) => `/dashboard/memorials/${id}/tributes` },
  { key: "care", label: "Care", path: (id) => `/dashboard/memorials/${id}/care` },
  { key: "photos", label: "Photos", path: (id) => `/dashboard/memorials/${id}/photos` },
  { key: "history", label: "History", path: (id) => `/dashboard/memorials/${id}/history` },
];

export function MemorialAdminTabs({
  memorialId,
  active,
  placeholder = false,
}: {
  memorialId?: string;
  active: TabKey;
  /** Placeholder mode for pages before a memorial ID exists (e.g. create flow). */
  placeholder?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-white p-2">
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        if (placeholder || !memorialId) {
          return (
            <span
              key={tab.key}
              className={
                isActive
                  ? "rounded-lg bg-maroon-100 px-3 py-1.5 text-sm font-medium text-maroon-800"
                  : "rounded-lg px-3 py-1.5 text-sm font-medium text-stone-400"
              }
              aria-disabled="true"
            >
              {tab.label}
            </span>
          );
        }
        return (
          <Link
            key={tab.key}
            href={tab.path(memorialId)}
            className={
              isActive
                ? "rounded-lg bg-maroon-700 px-3 py-1.5 text-sm font-medium text-white"
                : "rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
            }
            aria-current={isActive ? "page" : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
