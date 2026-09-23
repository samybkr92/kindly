'use client';

/**
 * Segmented control: equal segments on a soft track, with the same sliding
 * highlight pill as the dock — so switching tabs anywhere moves the same way.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string }[];
  label: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.id === value));

  return (
    <div role="tablist" aria-label={label} className="relative flex rounded-full bg-ink/[0.07] p-1">
      <span
        aria-hidden
        className="k-active k-slide absolute inset-y-1 left-1 rounded-full"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.id)}
            className={`relative z-10 min-w-0 flex-1 truncate rounded-full px-2 py-2 text-[13px] transition-colors ${
              on ? 'k-active-ink font-semibold' : 'font-medium text-muted hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
