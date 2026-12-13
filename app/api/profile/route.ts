import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { getAuthenticatedUserFromRequest } from '@/lib/auth';
import type { UserProfile } from '@/lib/nutrition';

function getProfileUserId(req: Request): string | null {
  const anonymousUserId = req.headers.get('x-anonymous-id');
  if (anonymousUserId && /^[0-9a-f-]{36}$/i.test(anonymousUserId)) return anonymousUserId;
  return null;
}

export async function GET(req: Request) {
  try {
    const session = getAuthenticatedUserFromRequest(req);
    const userId = session?.userId || getProfileUserId(req);
    if (!userId) return NextResponse.json({ error: 'Invalid profile identity.' }, { status: 400 });
    const db = await getDb();
    let profile = await db.collection('profiles').findOne({ userId });
    if (!profile && session) {
      const account = await db.collection('users').findOne(
        { userId },
        { projection: { anonymousUserId: 1 } },
      );
      if (typeof account?.anonymousUserId === 'string') {
        profile = await db.collection('profiles').findOne({ userId: account.anonymousUserId });
      }
    }
    return NextResponse.json({ profile }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: `Failed to load profile: ${msg}` }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthenticatedUserFromRequest(req);
    const userId = session?.userId || getProfileUserId(req);
    if (!userId) return NextResponse.json({ error: 'Invalid profile identity.' }, { status: 400 });
    const body = (await req.json()) as UserProfile;
    const db = await getDb();

    const cleanData = {
      ...body,
      userId,
      profileCompleted: true,
      updatedAt: new Date().toISOString(),
    };

    await db.collection('profiles').updateOne(
      { userId },
      { $set: cleanData },
      { upsert: true },
    );
    return NextResponse.json({ ok: true, profile: cleanData });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: `Failed to save profile: ${msg}` }, { status: 500 });
  }
}
