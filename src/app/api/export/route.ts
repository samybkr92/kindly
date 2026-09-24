import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth/session';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { exportData } from '@/lib/db/repositories/account';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Settings → Password and account → Download your information: everything
 * this account made, as one JSON file the browser saves.
 */
export async function GET(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
    await consumeRateLimit('export', userId.toHexString());

    const site = process.env.AUTH_URL ? new URL(process.env.AUTH_URL).origin : new URL(req.url).origin;
    const data = await exportData(userId, site);
    const handle = String((data.profile as { username?: string } | undefined)?.username ?? 'me').replace(/[^\w.-]/g, '');
    const day = new Date().toISOString().slice(0, 10);

    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="kindly-${handle}-${day}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    if (err && typeof err === 'object' && 'status' in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('[export]', err);
    return NextResponse.json({ error: 'Export failed.' }, { status: 500 });
  }
}
