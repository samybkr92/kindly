'use client';

import Link from 'next/link';
import { ChevronRightIcon } from '@/components/ui/icons-more';
import { CheckIcon } from '@/components/ui/icons';

/**
 * The pieces every settings screen is built from, so they all read alike:
 * grouped cards with a heading, rows with an icon, a label, an optional
 * explanation and whatever sits on the right (a value, a switch, a chevron).
 */

export function Group({
  title,
  note,
  children,
  id,
}: {
  title?: string;
  note?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="mt-6 scroll-mt-28 break-inside-avoid first:mt-2 lg:first:mt-0">
      {title && <h2 className="mb-2 px-1 text-[15px] font-bold tracking-[-0.01em] text-ink">{title}</h2>}
      <div className="k-card divide-y divide-line overflow-hidden !rounded-[24px]">{children}</div>
      {note && <p className="mt-2 px-1 text-[12.5px] leading-relaxed text-muted">{note}</p>}
    </section>
  );
}

export function RowIcon({ children, tone = 'plain' }: { children: React.ReactNode; tone?: 'plain' | 'danger' }) {
  return (
    <span
      aria-hidden
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
        tone === 'danger' ? 'bg-red-500/10 text-red-500' : 'bg-ink/[0.07] text-ink'
      }`}
    >
      {children}
    </span>
  );
}

function Body({ label, sub, danger }: { label: React.ReactNode; sub?: React.ReactNode; danger?: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className={`block text-[15px] font-semibold leading-snug ${danger ? 'text-red-500' : 'text-ink'}`}>
        {label}
      </span>
      {sub && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{sub}</span>}
    </span>
  );
}

const ROW = 'flex min-h-[58px] w-full items-center gap-3.5 px-4 py-3 text-left';

/** A row that opens another screen. */
export function LinkRow({
  href,
  icon,
  label,
  sub,
  value,
  danger,
  external,
}: {
  href: string;
  icon?: React.ReactNode;
  label: React.ReactNode;
  sub?: React.ReactNode;
  value?: React.ReactNode;
  danger?: boolean;
  external?: boolean;
}) {
  const inner = (
    <>
      {icon}
      <Body label={label} sub={sub} danger={danger} />
      {value !== undefined && value !== null && (
        <span className="max-w-[45%] shrink-0 truncate text-[13.5px] text-muted">{value}</span>
      )}
      <ChevronRightIcon size={17} className="shrink-0 text-muted/70" />
    </>
  );
  const cls = `${ROW} transition-colors hover:bg-ink/[0.035] active:bg-ink/[0.06]`;
  return external ? (
    <a href={href} className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

/** A row that does something in place (log out, add account…). */
export function ActionRow({
  icon,
  label,
  sub,
  onClick,
  danger,
  disabled,
  type = 'button',
  trailing,
}: {
  icon?: React.ReactNode;
  label: React.ReactNode;
  sub?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  trailing?: React.ReactNode;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${ROW} transition-colors hover:bg-ink/[0.035] active:bg-ink/[0.06] disabled:opacity-50`}
    >
      {icon}
      <Body label={label} sub={sub} danger={danger} />
      {trailing}
    </button>
  );
}

/** A plain row: a label on the left, a value on the right. */
export function InfoRow({ icon, label, sub, value }: {
  icon?: React.ReactNode; label: React.ReactNode; sub?: React.ReactNode; value?: React.ReactNode;
}) {
  return (
    <div className={ROW}>
      {icon}
      <Body label={label} sub={sub} />
      {value !== undefined && <span className="shrink-0 text-[13.5px] text-muted">{value}</span>}
    </div>
  );
}

/** An iOS-style switch. Monochrome, like the rest of kindly's controls. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40 ${
        checked ? 'bg-ink' : 'bg-ink/[0.16]'
      }`}
    >
      <span
        aria-hidden
        className="absolute left-[3px] top-[3px] h-6 w-6 rounded-full shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-transform duration-200"
        style={{
          transform: checked ? 'translateX(20px)' : 'none',
          background: checked ? 'rgb(var(--k-bg))' : '#fff',
        }}
      />
    </button>
  );
}

/** A row with a switch. The whole row is the hit area. */
export function ToggleRow({
  icon,
  label,
  sub,
  checked,
  onChange,
  disabled,
}: {
  icon?: React.ReactNode;
  label: string;
  sub?: React.ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={`${ROW} cursor-pointer select-none`}
      onClick={(e) => {
        if (disabled || (e.target as HTMLElement).closest('button')) return;
        onChange(!checked);
      }}
    >
      {icon}
      <Body label={label} sub={sub} />
      <Switch checked={checked} onChange={onChange} label={label} disabled={disabled} />
    </div>
  );
}

/** One option of a single choice (radio), with a check on the chosen one. */
export function ChoiceRow({
  label,
  sub,
  selected,
  onSelect,
  disabled,
  lang,
}: {
  label: string;
  sub?: React.ReactNode;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  lang?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      lang={lang}
      className={`${ROW} transition-colors hover:bg-ink/[0.035] disabled:opacity-50`}
    >
      <Body label={label} sub={sub} />
      <span
        aria-hidden
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
          selected ? 'bg-ink text-bg' : 'border-[1.5px] border-ink/25'
        }`}
      >
        {selected && <CheckIcon size={13} />}
      </span>
    </button>
  );
}

export function ChoiceGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="radiogroup" aria-label={label} className="divide-y divide-line">
      {children}
    </div>
  );
}

/** A small status line under a control. */
export function Status({ error, ok }: { error?: string | null; ok?: string | null }) {
  if (!error && !ok) return null;
  return (
    <p role={error ? 'alert' : 'status'} className={`mt-2 px-1 text-[13px] ${error ? 'text-red-500' : 'text-muted'}`}>
      {error ?? ok}
    </p>
  );
}
