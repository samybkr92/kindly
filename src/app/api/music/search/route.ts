import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth/session';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { searchSongs, storefront } from '@/lib/music/itunes';
import { getViewerLocale } from '@/lib/i18n/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Songs for the music picker: what's popular (no query) or a search. */
export async function GET(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
    await consumeRateLimit('music', userId.toHexString());

    const q = new URL(req.url).searchParams.get('q') ?? '';
    const country = storefront(req.headers.get('x-vercel-ip-country'), getViewerLocale());
    const songs = await searchSongs(q, country);
    return NextResponse.json({ songs }, { headers: { 'Cache-Control': 'private, max-age=300' } });
  } catch (err) {
    if (err && typeof err === 'object' && 'status' in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('[music/search]', err);
    return NextResponse.json({ error: 'Music search is not available right now.' }, { status: 502 });
  }
}
