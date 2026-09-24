'use client';

import { useState } from 'react';
import { PRESETS, type Adjust } from '@/lib/media/image-edit';

/** Pieces of the photo editor's control deck (see ImageEditor). */

export const chip = (on: boolean) =>
  `rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
    on ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/15'
  }`;

const PARAMS: { key: keyof Adjust; label: string; min: number }[] = [
  { key: 'brightness', label: 'Brightness', min: -100 },
  { key: 'contrast', label: 'Contrast', min: -100 },
  { key: 'saturation', label: 'Saturation', min: -100 },
  { key: 'warmth', label: 'Warmth', min: -100 },
  { key: 'fade', label: 'Fade', min: 0 },
];

const same = (a: Adjust, b: Adjust) => (Object.keys(a) as (keyof Adjust)[]).every((k) => a[k] === b[k]);

/** One setting at a time, Instagram-style: pick it, then drag its slider. */
export function AdjustPanel({ adjust, onChange }: { adjust: Adjust; onChange: (a: Adjust) => void }) {
  const [param, setParam] = useState<keyof Adjust>('brightness');
  const p = PARAMS.find((x) => x.key === param)!;
  return (
    <div>
      <div className="k-no-scrollbar -mx-4 mb-1 flex gap-2 overflow-x-auto px-4 pb-1">
        {PARAMS.map((x) => (
          <button
            key={x.key}
            type="button"
            onClick={() => setParam(x.key)}
            aria-pressed={param === x.key}
            className={`relative shrink-0 ${chip(param === x.key)}`}
          >
            {x.label}
            {adjust[x.key] !== 0 && param !== x.key && (
              <span className="absolute right-1.5 top-1 h-1.5 w-1.5 rounded-full bg-white" />
            )}
          </button>
        ))}
      </div>
      <Slider
        label={p.label}
        value={adjust[p.key]}
        min={p.min}
        max={100}
        step={1}
        format={(v) => (v > 0 ? `+${v}` : `${v}`)}
        onChange={(v) => onChange({ ...adjust, [p.key]: v })}
        onReset={() => onChange({ ...adjust, [p.key]: 0 })}
      />
      <p className="mt-1 text-center text-[11.5px] text-white/45">Tap a value to reset it.</p>
    </div>
  );
}

export function FilterStrip({
  adjust, thumbs, onPick,
}: {
  adjust: Adjust;
  thumbs: Record<string, string>;
  onPick: (a: Adjust) => void;
}) {
  const selected = PRESETS.find((p) => same(p.adjust, adjust))?.id;
  return (
    <div className="k-no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 pt-1">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onPick(p.adjust)}
          aria-pressed={selected === p.id}
          className="flex w-[72px] shrink-0 flex-col items-center gap-1.5"
        >
          <span
            className={`block h-[72px] w-[72px] overflow-hidden rounded-2xl bg-white/10 transition ${
              selected === p.id ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : 'opacity-85'
            }`}
          >
            {thumbs[p.id] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumbs[p.id]} alt="" className="block h-full w-full object-cover" />
            )}
          </span>
          <span className={`text-[12px] font-semibold ${selected === p.id ? 'text-white' : 'text-white/65'}`}>
            {p.name}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Slider({
  label, value, min, max, step, format, onChange, onReset,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  onReset: () => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-center justify-between text-[12.5px] font-semibold text-white/65">
        <span>{label}</span>
        <button type="button" onClick={onReset} className="tabular-nums text-white" aria-label={`Reset ${label}`}>
          {format(value)}
        </button>
      </div>
      <input
        type="range"
        className="k-range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ ['--k-fill' as string]: `${pct}%` }}
      />
    </div>
  );
}

export function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1 rounded-2xl py-2 text-[11.5px] font-semibold text-white/80 transition hover:bg-white/[0.06] active:scale-95"
    >
      {children}
      {label}
    </button>
  );
}
