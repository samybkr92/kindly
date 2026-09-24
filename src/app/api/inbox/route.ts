import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth/session';
import { listConversations } from '@/lib/db/repositories/messages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The viewer's inbox as JSON, for the live list to refetch when it changes. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const conversations = await listConversations(userId);
  return NextResponse.json({ conversations }, { headers: { 'Cache-Control': 'no-store' } });
}
