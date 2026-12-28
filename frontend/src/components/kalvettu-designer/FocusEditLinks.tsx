export function FocusEditLinks({
  href,
  largeWorkspace,
}: {
  href: string;
  largeWorkspace?: boolean;
}) {
  if (largeWorkspace) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      <a
        href={href}
        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
      >
        Edit large
      </a>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
      >
        New tab
      </a>
    </div>
  );
}
