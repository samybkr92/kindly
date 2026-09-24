'use client';

import { useFormStatus } from 'react-dom';
import type {
  ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes,
} from 'react';
import { sized } from '@/lib/media/src';

/** Shared shell styling so every surface picks up the active theme preset. */
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`k-card ${className}`}>{children}</div>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-full font-medium ' +
    'transition-[opacity,transform] active:scale-[0.97] disabled:active:scale-100 ' +
    'disabled:opacity-40 disabled:cursor-not-allowed ' +
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const sizes = { sm: 'px-3 py-1.5 text-sm min-h-[36px]', md: 'px-5 py-2.5 text-sm min-h-[44px]' };
  const variants = {
    primary: 'bg-ink text-bg hover:opacity-85',
    ghost: 'border border-line text-ink hover:bg-ink/5',
    danger: 'border border-line text-ink hover:bg-red-500/10',
  };
  return <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />;
}

/**
 * Submit button that knows whether its own form is in flight.
 *
 * React 18 splits this from the form state: `useFormState` returns no pending
 * flag, so `useFormStatus` reads it from the nearest parent <form>. That only
 * works from a child component, which is why this exists separately from
 * Button rather than being a prop on it.
 */
export function SubmitButton({
  children,
  pendingLabel,
  disabled,
  variant = 'primary',
  size = 'md',
  className = '',
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={pending || disabled}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}

export function Field({
  label, error, hint, children,
}: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-muted">{label}</span>
      {children}
      {hint && !error && <span className="text-xs text-muted">{hint}</span>}
      {error && <span role="alert" className="text-xs text-red-500">{error}</span>}
    </label>
  );
}

const inputBase =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[16px] text-ink ' +
  'placeholder:text-muted focus:border-accent focus:outline-none';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  // 16px font size stops iOS Safari zooming the viewport on focus.
  return <input {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputBase} cursor-pointer ${props.className ?? ''}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputBase} resize-y ${props.className ?? ''}`} />;
}

export function Avatar({
  src, name, size = 40,
}: { src: string | null; name: string; size?: number }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={sized(src, size)}
        alt=""
        width={size}
        height={size}
        // Block, not inline: an inline image sits on a text baseline and
        // leaves a sliver under itself, which made every ring around an
        // avatar thicker at the bottom than at the top.
        className="block shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  // A deterministic hue per person, so an avatarless account still reads as a
  // distinct individual in a list instead of a row of identical grey discs.
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;

  return (
    <span
      aria-hidden
      className="k-avatar-fallback flex shrink-0 items-center justify-center rounded-full font-display"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(140deg, hsl(${h} 42% 32%), hsl(${(h + 38) % 360} 38% 20%))`,
        color: `hsl(${h} 30% 88%)`,
      }}
    >
      {name.slice(0, 1).toLowerCase()}
    </span>
  );
}

export function Banner({ kind, children }: { kind: 'error' | 'info' | 'success'; children: React.ReactNode }) {
  const tones = {
    error: 'border-red-500/30 bg-red-500/5 text-red-600',
    info: 'border-line bg-ink/5 text-ink',
    success: 'border-green-600/30 bg-green-600/5 text-green-700',
  };
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-3.5 py-2.5 text-sm ${tones[kind]}`}>
      {children}
    </p>
  );
}

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-16 text-center">
      <p className="font-display text-base text-ink">{title}</p>
      {body && <p className="max-w-xs text-sm text-muted">{body}</p>}
    </div>
  );
}
