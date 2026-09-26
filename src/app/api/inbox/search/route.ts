import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth/session';
import { searchProfiles } from '@/lib/db/repositories/profiles';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') ?? '';
  if (!q.trim()) return NextResponse.json({ users: [] });

  const users = await searchProfiles(q.trim(), userId, 15);
  // Exclude self from search results
  const filtered = users.filter((u) => u.id !== userId.toHexString());

  return NextResponse.json({ users: filtered }, { headers: { 'Cache-Control': 'no-store' } });
}
