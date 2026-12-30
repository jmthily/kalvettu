"use client";

import { useMemo, useState } from "react";

export type SearchableSelectOption = {
  value: string;
  label: string;
};

function matchesQuery(label: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return label.toLowerCase().includes(needle);
}

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  emptyOption,
  alwaysOptions = [],
  searchPlaceholder = "Search by name…",
  required,
  disabled,
  selectClassName = "w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  emptyOption?: SearchableSelectOption;
  alwaysOptions?: SearchableSelectOption[];
  searchPlaceholder?: string;
  required?: boolean;
  disabled?: boolean;
  selectClassName?: string;
}) {
  const [query, setQuery] = useState("");
  const searchId = id ? `${id}-search` : undefined;

  const filtered = useMemo(() => {
    const next = options.filter((option) => matchesQuery(option.label, query));
    if (value && !next.some((option) => option.value === value)) {
      const selected = options.find((option) => option.value === value);
      if (selected) return [selected, ...next];
    }
    return next;
  }, [options, query, value]);

  const showNoMatches = query.trim().length > 0 && filtered.length === 0;

  return (
    <div className="space-y-1.5">
      <input
        id={searchId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={searchPlaceholder}
        aria-label={searchPlaceholder}
        disabled={disabled}
        autoComplete="off"
        className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-400 focus:outline-none focus:ring-2 focus:ring-maroon-100"
      />
      <select
        id={id}
        value={value}
        required={required}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={selectClassName}
      >
        {emptyOption && (
          <option value={emptyOption.value}>{emptyOption.label}</option>
        )}
        {filtered.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {alwaysOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {showNoMatches && (
        <p className="text-xs text-stone-500">No matching people.</p>
      )}
    </div>
  );
}
