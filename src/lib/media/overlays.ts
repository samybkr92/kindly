export type OverlayKind = 'text' | 'emoji' | 'song';

/** Position is stored as a percentage so stickers survive different screens. */
export interface MediaOverlay {
  id: string;
  kind: OverlayKind;
  value: string;
  x: number;
  y: number;
  hidden?: boolean;
}

export function parseOverlays(value: unknown): MediaOverlay[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is MediaOverlay => {
        if (!item || typeof item !== 'object') return false;
        const o = item as Record<string, unknown>;
        return ['text', 'emoji', 'song'].includes(String(o.kind)) && typeof o.value === 'string';
      })
      .slice(0, 12)
      .map((o) => ({
        id: String(o.id || crypto.randomUUID()), kind: o.kind, value: o.value.slice(0, 180),
        x: Math.max(4, Math.min(96, Number(o.x) || 50)), y: Math.max(4, Math.min(96, Number(o.y) || 50)), hidden: Boolean(o.hidden),
      }));
  } catch { return []; }
}
