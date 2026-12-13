import { NextResponse } from 'next/server';
import { getAuthenticatedUserFromRequest } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import type { UserProfile } from '@/lib/nutrition';

const FREE_SCAN_LIMIT = 5;

const DEFAULT_SCAN_PROFILE: UserProfile = {
  name: 'Guest',
  age: 25,
  sex: 'male',
  weightKg: 70,
  heightCm: 170,
  activityLevel: 'moderate',
  goal: 'maintain',
  dietType: 'vegetarian',
  medicalConditions: [],
  allergies: [],
};

interface ScanAccess {
  profile: UserProfile;
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

export async function withScanAccess(
  req: Request,
  analyze: (access: ScanAccess) => Promise<Response>,
): Promise<Response> {
  const session = getAuthenticatedUserFromRequest(req);
  const anonymousUserId = req.headers.get('x-anonymous-id');
  const userId = session?.userId || anonymousUserId;

  if (!userId || (!session && !/^[0-9a-f-]{36}$/i.test(userId))) {
    return NextResponse.json({ error: 'Unable to identify this scanning session.' }, { status: 400 });
  }

  const db = await getDb();
  let creditUserId = userId;
  if (session) {
    const account = await db.collection('users').findOne(
      { userId },
      { projection: { anonymousUserId: 1 } },
    );
    if (
      typeof account?.anonymousUserId === 'string' &&
      /^[0-9a-f-]{36}$/i.test(account.anonymousUserId)
    ) {
      creditUserId = account.anonymousUserId;
    }
  }

  const profiles = db.collection('profiles');
  const storedProfile =
    (await profiles.findOne({ userId })) ||
    (creditUserId !== userId ? await profiles.findOne({ userId: creditUserId }) : null);
  const hasSavedProfile = storedProfile?.profileCompleted === true;
  const profile = storedProfile ? (storedProfile as unknown as UserProfile) : DEFAULT_SCAN_PROFILE;
  const credits = db.collection<{ _id: string; count: number }>('scanCredits');
  let reserved = false;
  let creditsRemaining: number | undefined;

  if (!hasSavedProfile) {
    try {
      const result = await credits.updateOne(
        { _id: creditUserId, count: { $lt: FREE_SCAN_LIMIT } },
        { $inc: { count: 1 } },
        { upsert: true },
      );
      reserved = result.modifiedCount === 1 || result.upsertedCount === 1;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }

    if (!reserved) {
      const creditDoc = await credits.findOne({ _id: creditUserId });
      return NextResponse.json(
        {
          error: 'You have used all 5 free scans. Create and save your health profile to continue scanning.',
          profileRequired: true,
          creditsUsed: creditDoc?.count ?? FREE_SCAN_LIMIT,
        },
        { status: 403 },
      );
    }

    const creditDoc = await credits.findOne({ _id: creditUserId });
    creditsRemaining = Math.max(0, FREE_SCAN_LIMIT - (creditDoc?.count ?? 1));
  }

  try {
    const response = await analyze({ profile });
    if (!response.ok && reserved) {
      await credits.updateOne({ _id: creditUserId, count: { $gt: 0 } }, { $inc: { count: -1 } });
      return response;
    }

    if (creditsRemaining !== undefined) {
      const headers = new Headers(response.headers);
      headers.set('X-Free-Scans-Remaining', String(creditsRemaining));
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }
    return response;
  } catch (error) {
    if (reserved) {
      await credits.updateOne({ _id: creditUserId, count: { $gt: 0 } }, { $inc: { count: -1 } });
    }
    throw error;
  }
}
