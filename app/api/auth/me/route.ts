import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { getUserFromRequest, ensureDemoUserAndMigrate } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    await ensureDemoUserAndMigrate();

    const session = await getUserFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { user: null, profile: null },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const db = await getDb();
    const user = await db.collection('users').findOne({ userId: session.userId });
    if (!user) {
      return NextResponse.json(
        { user: null, profile: null },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    let profile = await db.collection('profiles').findOne({ userId: session.userId });
    if (!profile) {
      const account = await db.collection('users').findOne(
        { userId: session.userId },
        { projection: { anonymousUserId: 1 } },
      );
      if (typeof account?.anonymousUserId === 'string') {
        profile = await db.collection('profiles').findOne({ userId: account.anonymousUserId });
      }
    }

    return NextResponse.json({
      user: { userId: user.userId, email: user.email, name: user.name },
      profile: profile || null,
    }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load account';
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
