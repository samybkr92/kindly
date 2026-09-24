'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CENTERED, NO_ADJUST, PRESETS, angle, applyMatrix, clampFraming, colorMatrix, coverScale,
  isNeutral, loadImage, reduced, renderPhoto,
  type Adjust, type Aspect, type EditResult, type EditState, type Framing,
} from '@/lib/media/image-edit';
import { CropIcon, FlipIcon, FocusIcon, RotateIcon, SlidersIcon, SparkleIcon, UndoIcon } from '@/components/ui/icons';
import { AdjustPanel, FilterStrip, Slider, Tool, chip } from './EditorParts';

export type { Aspect, EditResult, EditState } from '@/lib/media/image-edit';
export { ASPECTS } from '@/lib/media/image-edit';

type Tab = 'frame' | 'adjust' | 'filters';
type Pt = { x: number; y: number };
type Gesture =
  | { kind: 'pan'; p0: Pt; f0: Framing }
  | { kind: 'pinch'; d0: number; m0: Pt; f0: Framing }
  | null;

const clampZoom = (z: number) => Math.min(8, Math.max(1, z));

/**
 * The photo editor: frame it (drag to move, pinch / scroll to zoom, rotate,
 * straighten, flip, one tap to re-centre), then adjust the light and colour
 * or pick a filter. Instagram's editor, on a black stage in every mode so the
 * photo is judged on its own.
 *
 * The photo always covers the frame — no empty corners are possible — and
 * the saved file is rendered from the full-resolution original (see
 * lib/media/image-edit for the quality rules).
 */
export function ImageEditor({
  source,
  title = 'Edit photo',
  aspects,
  circle = false,
  maxLong,
  initial,
  onCancel,
  onDone,
}: {
  source: File | string;
  title?: string;
  aspects: Aspect[];
  /** Show a round guide (profile photos); the file itself stays square. */
  circle?: boolean;
  /** Long edge of the saved photo, at most. */
  maxLong: number;
  initial?: Partial<EditState>;
  onCancel: () => void;
  onDone: (result: EditResult) => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [aspect, setAspect] = useState<number | null>(
    initial?.aspect !== undefined ? initial.aspect : aspects[0].value
  );
  const [framing, setFraming] = useState<Framing>(CENTERED);
  const [adjust, setAdjust] = useState<Adjust>(initial?.adjust ?? NO_ADJUST);
  const [tab, setTab] = useState<Tab>('frame');
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [preview, setPreview] = useState({ w: 0, h: 0 });
  const [interacting, setInteracting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  // Transitions switch on only once the photo has been placed, so opening the
  // editor never shows it growing out of nothing.
  const [settled, setSettled] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const base = useRef<ImageData | null>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<Gesture>(null);
  const pendingInit = useRef<Framing | null>(initial?.framing ?? null);
  const lastFrame = useRef({ w: 0, h: 0 });
  const raf = useRef(0);

  // ---- Load ---------------------------------------------------------------
  useEffect(() => {
    let alive = true;
    loadImage(source)
      .then((im) => alive && setImg(im))
      .catch((e: Error) => alive && setFailed(e.message));
    return () => {
      alive = false;
    };
  }, [source]);

  // Preview (a clean reduced copy the adjustments repaint) and filter thumbs.
  useEffect(() => {
    if (!img || !view.current) return;
    const prev = reduced(img, 1400);
    base.current = prev.ctx.getImageData(0, 0, prev.c.width, prev.c.height);
    view.current.width = prev.c.width;
    view.current.height = prev.c.height;
    // First paint now, not on the next animation frame: a tab opened in the
    // background gets no frames, and the photo would sit black until shown.
    view.current.getContext('2d')?.putImageData(base.current, 0, 0);
    setPreview({ w: prev.c.width, h: prev.c.height });

    const small = reduced(img, 200);
    const side = Math.min(small.c.width, small.c.height);
    const t = document.createElement('canvas');
    t.width = t.height = 112;
    const tctx = t.getContext('2d')!;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(small.c, (small.c.width - side) / 2, (small.c.height - side) / 2, side, side, 0, 0, 112, 112);
    const thumb = tctx.getImageData(0, 0, 112, 112);
    const out: Record<string, string> = {};
    for (const p of PRESETS) {
      const d = new ImageData(new Uint8ClampedArray(thumb.data), 112, 112);
      if (!isNeutral(p.adjust)) applyMatrix(d.data, colorMatrix(p.adjust));
      tctx.putImageData(d, 0, 0);
      out[p.id] = t.toDataURL('image/jpeg', 0.86);
    }
    setThumbs(out);
  }, [img]);

  // Repaint the preview when the adjustments change (once per frame).
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const b = base.current;
      const ctx = view.current?.getContext('2d');
      if (!b || !ctx) return;
      if (isNeutral(adjust)) return ctx.putImageData(b, 0, 0);
      const d = new ImageData(new Uint8ClampedArray(b.data), b.width, b.height);
      applyMatrix(d.data, colorMatrix(adjust));
      ctx.putImageData(d, 0, 0);
    });
  }, [adjust, preview]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- Geometry -----------------------------------------------------------
  const W = img?.naturalWidth || 1;
  const H = img?.naturalHeight || 1;
  const turned = framing.quarter % 2 === 1;
  const ratio = aspect ?? (turned ? H / W : W / H);
  const room = { w: Math.max(0, stage.w - 40), h: Math.max(0, stage.h - 40) };
  const fw = Math.round(Math.min(room.w, room.h * ratio));
  const fh = Math.round(fw / ratio);

  const commit = useCallback((f: Framing) => setFraming(clampFraming(f, W, H, fw, fh)), [W, H, fw, fh]);
  const commitRef = useRef(commit);
  commitRef.current = commit;
  const framingRef = useRef(framing);
  framingRef.current = framing;

  // Keep the framing proportional when the frame resizes (rotation, a new
  // shape, a rotated phone); apply a remembered framing once sizes are known.
  useEffect(() => {
    if (!img || !fw || !fh) return;
    const prev = lastFrame.current;
    setFraming((f) => {
      let next = f;
      if (pendingInit.current) {
        next = { ...pendingInit.current, x: pendingInit.current.x * fw, y: pendingInit.current.y * fh };
        pendingInit.current = null;
      } else if (prev.w && prev.h) {
        next = { ...f, x: (f.x * fw) / prev.w, y: (f.y * fh) / prev.h };
      }
      return clampFraming(next, W, H, fw, fh);
    });
    lastFrame.current = { w: fw, h: fh };
  }, [img, fw, fh, W, H]);

  // ---- Gestures -----------------------------------------------------------
  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) };
  };

  function begin() {
    const pts = [...pointers.current.values()];
    if (pts.length === 1) gesture.current = { kind: 'pan', p0: pts[0], f0: framingRef.current };
    else if (pts.length >= 2) {
      const [p, q] = pts;
      gesture.current = {
        kind: 'pinch',
        d0: Math.hypot(p.x - q.x, p.y - q.y) || 1,
        m0: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
        f0: framingRef.current,
      };
    } else gesture.current = null;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!img || busy) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    begin();
    setInteracting(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pan') {
      const p = pointers.current.values().next().value as Pt;
      commit({ ...g.f0, x: g.f0.x + p.x - g.p0.x, y: g.f0.y + p.y - g.p0.y });
    } else {
      const [p, q] = [...pointers.current.values()];
      const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      const zoom = clampZoom((g.f0.zoom * Math.hypot(p.x - q.x, p.y - q.y)) / g.d0);
      const r = zoom / g.f0.zoom;
      commit({ ...g.f0, zoom, x: m.x + (g.f0.x - g.m0.x) * r, y: m.y + (g.f0.y - g.m0.y) * r });
    }
  }

  function onPointerEnd(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    begin();
    if (!pointers.current.size) setInteracting(false);
  }

  // Wheel / trackpad zoom, anchored under the cursor.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = framingRef.current;
      const r0 = el.getBoundingClientRect();
      const c = { x: e.clientX - (r0.left + r0.width / 2), y: e.clientY - (r0.top + r0.height / 2) };
      const zoom = clampZoom(f.zoom * Math.exp(-e.deltaY * 0.0018));
      const r = zoom / f.zoom;
      commitRef.current({ ...f, zoom, x: c.x + (f.x - c.x) * r, y: c.y + (f.y - c.y) * r });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // ---- Actions ------------------------------------------------------------
  const center = () => commit({ ...framing, x: 0, y: 0 });
  const zoomTo = (z: number) => {
    const zoom = clampZoom(z);
    const r = zoom / framing.zoom;
    commit({ ...framing, zoom, x: framing.x * r, y: framing.y * r });
  };
  const reset = () => {
    setAspect(aspects[0].value);
    setAdjust(NO_ADJUST);
    setFraming(CENTERED);
  };

  async function done() {
    if (!img || busy || !fw) return;
    setBusy(true);
    // Let "Saving" paint before the heavy lifting.
    await new Promise((r) => setTimeout(r, 40));
    try {
      const file = await renderPhoto(img, framing, adjust, { w: fw, h: fh }, maxLong);
      onDone({ file, adjust, aspect, framing: { ...framing, x: framing.x / fw, y: framing.y / fh } });
    } catch (err) {
      setFailed(err instanceof Error ? err.message : 'That photo could not be saved.');
      setBusy(false);
    }
  }

  const doneRef = useRef(done);
  doneRef.current = done;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter' && (e.target as HTMLElement | null)?.tagName !== 'BUTTON') void doneRef.current();
    };
    window.addEventListener('keydown', key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = overflow;
    };
  }, [onCancel]);

  const placed = Boolean(img && preview.w && fw);
  useEffect(() => {
    if (!placed || settled) return;
    const t = setTimeout(() => setSettled(true), 60);
    return () => clearTimeout(t);
  }, [placed, settled]);

  // ---- Render -------------------------------------------------------------
  const theta = angle(framing);
  const k = preview.w ? (coverScale(W, H, fw, fh, theta) * framing.zoom * W) / preview.w : 0;
  const deg = (theta * 180) / Math.PI;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex flex-col bg-black text-white"
      style={{ height: '100dvh' }}
    >
      <header
        className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 10px)' }}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-10 rounded-full px-3 text-[15px] font-medium text-white/75 hover:text-white disabled:opacity-40"
        >
          Cancel
        </button>
        <p className="truncate text-[15px] font-bold">{title}</p>
        <button
          type="button"
          onClick={() => void done()}
          disabled={!img || busy}
          className="flex h-10 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold text-black transition active:scale-95 disabled:opacity-60"
        >
          {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-black border-t-transparent" />}
          {busy ? 'Saving' : 'Done'}
        </button>
      </header>

      <div
        ref={stageRef}
        className="relative min-h-0 flex-1 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDoubleClick={center}
      >
        <canvas
          ref={view}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
          style={{
            width: preview.w,
            height: preview.h,
            marginLeft: -preview.w / 2,
            marginTop: -preview.h / 2,
            opacity: placed ? 1 : 0,
            transform: `translate(${framing.x}px, ${framing.y}px) rotate(${deg}deg) scale(${framing.flip ? -k : k}, ${k})`,
            transition: settled && !interacting ? 'transform 200ms cubic-bezier(0.2, 0, 0, 1)' : 'none',
            willChange: 'transform',
          }}
        />

        {img && fw > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2"
            style={{
              width: fw,
              height: fh,
              marginLeft: -fw / 2,
              marginTop: -fh / 2,
              borderRadius: circle ? 9999 : 6,
              boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.66)',
            }}
          >
            <div className="absolute inset-0 rounded-[inherit] border border-white/80" />
            <div
              className={`absolute inset-0 overflow-hidden rounded-[inherit] transition-opacity duration-200 ${
                interacting ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {[1, 2].map((n) => (
                <span key={`v${n}`} className="absolute inset-y-0 w-px bg-white/40" style={{ left: `${(n * 100) / 3}%` }} />
              ))}
              {[1, 2].map((n) => (
                <span key={`h${n}`} className="absolute inset-x-0 h-px bg-white/40" style={{ top: `${(n * 100) / 3}%` }} />
              ))}
            </div>
          </div>
        )}

        {!img && !failed && (
          <span className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
        )}
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-8 text-center">
            <p className="text-[15px] font-semibold">{failed}</p>
            {typeof source !== 'string' && !img && (
              <button
                type="button"
                onClick={() => onDone({ file: source, framing: CENTERED, adjust: NO_ADJUST, aspect, raw: true })}
                className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-black"
              >
                Use it as it is
              </button>
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <div className="mx-auto w-full max-w-md">
          {tab === 'frame' && (
            <div className="flex flex-col gap-1">
              {aspects.length > 1 && (
                <div className="mb-2 flex justify-center gap-2">
                  {aspects.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => {
                        setAspect(a.value);
                        setFraming((f) => ({ ...f, x: 0, y: 0 }));
                      }}
                      aria-pressed={aspect === a.value}
                      className={chip(aspect === a.value)}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
              <Slider
                label="Zoom"
                value={framing.zoom}
                min={1}
                max={4}
                step={0.01}
                format={(v) => `${v.toFixed(1)}×`}
                onChange={zoomTo}
                onReset={() => zoomTo(1)}
              />
              <Slider
                label="Straighten"
                value={framing.straighten}
                min={-45}
                max={45}
                step={0.5}
                format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}°`}
                onChange={(v) => commit({ ...framing, straighten: v })}
                onReset={() => commit({ ...framing, straighten: 0 })}
              />
              <div className="mt-1 grid grid-cols-4 gap-1">
                <Tool label="Rotate" onClick={() => commit({ ...framing, quarter: (framing.quarter + 1) % 4, x: 0, y: 0 })}>
                  <RotateIcon size={22} />
                </Tool>
                <Tool label="Flip" onClick={() => commit({ ...framing, flip: !framing.flip })}>
                  <FlipIcon size={22} />
                </Tool>
                <Tool label="Center" onClick={center}>
                  <FocusIcon size={22} />
                </Tool>
                <Tool label="Reset" onClick={reset}>
                  <UndoIcon size={22} />
                </Tool>
              </div>
            </div>
          )}

          {tab === 'adjust' && <AdjustPanel adjust={adjust} onChange={setAdjust} />}

          {tab === 'filters' && <FilterStrip adjust={adjust} thumbs={thumbs} onPick={setAdjust} />}

          <nav className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-white/[0.08] p-1" aria-label="Editor">
            {(
              [
                ['frame', 'Frame', CropIcon],
                ['adjust', 'Adjust', SlidersIcon],
                ['filters', 'Filters', SparkleIcon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={tab === id}
                className={`flex h-10 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold transition ${
                  tab === id ? 'bg-white text-black' : 'text-white/70 hover:text-white'
                }`}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
