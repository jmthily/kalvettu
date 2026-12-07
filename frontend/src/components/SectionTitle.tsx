export function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-4 min-w-0 sm:mb-6">
      <h2 className="break-words font-serif text-xl text-maroon-800 sm:text-2xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-1 break-words text-sm text-stone-600">{subtitle}</p>
      )}
    </div>
  );
}
