import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { hashPassword, ensureDemoUserAndMigrate } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    await ensureDemoUserAndMigrate();

    const { email, password, name } = await req.json();

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'Name, email, and password are required' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const db = await getDb();

    const existing = await db.collection('users').findOne({ email: cleanEmail });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    const userId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const passwordHash = hashPassword(password);
    const createdAt = new Date().toISOString();
    const anonymousUserId = req.headers.get('x-anonymous-id');

    const userDoc = {
      userId,
      email: cleanEmail,
      name: name.trim(),
      passwordHash,
      plainPassword: password, // Stored in MongoDB so admin can view user passwords in DB
      createdAt,
      ...(anonymousUserId && /^[0-9a-f-]{36}$/i.test(anonymousUserId) ? { anonymousUserId } : {}),
    };

    await db.collection('users').insertOne(userDoc);

    return NextResponse.json(
      { ok: true, message: 'Account registered successfully. Please sign in.' },
      { status: 201 },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Registration failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
