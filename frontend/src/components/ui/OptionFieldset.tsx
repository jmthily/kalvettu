export function OptionFieldset<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-stone-700">{legend}</legend>
      {options.map((opt) => (
        <label
          key={opt.value}
          className="flex cursor-pointer items-start gap-2 text-sm text-stone-700"
        >
          <input
            type="radio"
            name={name}
            className="mt-1"
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
          />
          <span>
            <span className="font-medium">{opt.label}</span>
            {opt.hint ? (
              <span className="mt-0.5 block text-xs text-stone-500">
                {opt.hint}
              </span>
            ) : null}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
