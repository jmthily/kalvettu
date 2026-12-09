import Link from "next/link";

type TabKey =
  | "edit"
  | "family"
  | "events"
  | "tributes"
  | "care"
  | "photos"
  | "print"
  | "history";

const tabs: { key: TabKey; label: string; path: (id: string) => string }[] = [
  { key: "edit", label: "Edit", path: (id) => `/dashboard/memorials/${id}/edit` },
  { key: "family", label: "Family", path: (id) => `/dashboard/memorials/${id}/family` },
  { key: "events", label: "Events", path: (id) => `/dashboard/memorials/${id}/events` },
  { key: "tributes", label: "Tributes", path: (id) => `/dashboard/memorials/${id}/tributes` },
  { key: "care", label: "Care", path: (id) => `/dashboard/memorials/${id}/care` },
  { key: "photos", label: "Media", path: (id) => `/dashboard/memorials/${id}/photos` },
  { key: "print", label: "Kalvettu", path: (id) => `/dashboard/memorials/${id}/print` },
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
  const tabClass = (isActive: boolean, enabled: boolean) => {
    if (!enabled) {
      return isActive
        ? "shrink-0 rounded-lg bg-maroon-100 px-2.5 py-1.5 text-xs font-medium text-maroon-800 sm:px-3 sm:text-sm"
        : "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-400 sm:px-3 sm:text-sm";
    }
    return isActive
      ? "shrink-0 rounded-lg bg-maroon-700 px-2.5 py-1.5 text-xs font-medium text-white sm:px-3 sm:text-sm"
      : "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 sm:px-3 sm:text-sm";
  };

  return (
    <div className="-mx-1 mb-6 overflow-x-auto">
      <div className="flex w-max min-w-full flex-nowrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white p-2 sm:gap-2">
        {tabs.map((tab) => {
          const isActive = tab.key === active;
          if (placeholder || !memorialId) {
            return (
              <span
                key={tab.key}
                className={tabClass(isActive, false)}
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
              className={tabClass(isActive, true)}
              aria-current={isActive ? "page" : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
