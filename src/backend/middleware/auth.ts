import { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { userProfiles } from '../../db/schema.ts';

const BOOTSTRAPPED_ADMIN_EMAIL = 'toufiq2006ahmed@gmail.com';

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://xyxzeeykjshxnosodurd.supabase.co'
).replace(/\/+$/, '');

const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_ZmQKhqqmGVCF9h8nV61wPg_WnVR5JWO';

export interface VerifiedAuthUser {
  uid: string;
  email?: string;
  email_verified: boolean;
  name?: string;
}

export interface AuthUserProfile {
  id: number;
  firebaseUid: string;
  fullName: string;
  email: string;
  institution: string | null;
  researchField: string | null;
  country: string | null;
  role: string;
  status: string;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  user?: VerifiedAuthUser;
  profile?: AuthUserProfile;
}

async function verifySupabaseToken(token: string): Promise<VerifiedAuthUser> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  let res: globalThis.Response;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    throw new Error(`Supabase token verification failed (${res.status})`);
  }

  const data = (await res.json()) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
    user_metadata?: {
      full_name?: string;
      name?: string;
    };
  };

  if (!data?.id) {
    throw new Error('Invalid Supabase user payload.');
  }

  return {
    uid: data.id,
    email: data.email,
    email_verified: Boolean(data.email_confirmed_at),
    name: data.user_metadata?.full_name || data.user_metadata?.name,
  };
}

export async function syncOrFetchProfile(
  decoded: VerifiedAuthUser,
  overrides?: {
    fullName?: string;
    institution?: string;
    researchField?: string;
    country?: string;
  }
): Promise<AuthUserProfile> {
  const uid = decoded.uid;
  const email = decoded.email || `${uid}@users.edna-explorer.local`;
  const isBootstrappedAdmin =
    decoded.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
    decoded.email_verified === true;

  const existing = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.firebaseUid, uid))
    .limit(1);

  if (existing.length > 0) {
    const current = existing[0];
    if (isBootstrappedAdmin && current.role !== 'ADMIN') {
      const updated = await db
        .update(userProfiles)
        .set({ role: 'ADMIN' })
        .where(eq(userProfiles.firebaseUid, uid))
        .returning();
      return updated[0];
    }
    return current;
  }

  const safeFullName =
    (overrides?.fullName || decoded.name || email.split('@')[0] || 'Researcher').slice(0, 120);

  await db
    .insert(userProfiles)
    .values({
      firebaseUid: uid,
      fullName: safeFullName,
      email: email.slice(0, 160),
      institution: overrides?.institution ? overrides.institution.slice(0, 160) : null,
      researchField: overrides?.researchField ? overrides.researchField.slice(0, 120) : null,
      country: overrides?.country ? overrides.country.slice(0, 100) : null,
      role: isBootstrappedAdmin ? 'ADMIN' : 'USER',
      status: 'active',
    })
    .onConflictDoNothing({ target: userProfiles.firebaseUid });

  const inserted = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.firebaseUid, uid))
    .limit(1);

  if (!inserted[0]) {
    throw new Error('Failed to synchronize researcher profile.');
  }
  return inserted[0];
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is empty.' });
  }

  let decoded: VerifiedAuthUser;
  try {
    decoded = await verifySupabaseToken(token);
    req.user = decoded;
  } catch (err) {
    console.error('Supabase token verification error:', err);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }

  try {
    const profile = await syncOrFetchProfile(decoded);
    if (profile.status === 'suspended') {
      return res.status(403).json({
        error: 'This researcher account has been suspended by an administrator.',
      });
    }

    req.profile = profile;
    next();
  } catch (err) {
    console.error('Profile sync/database error:', err);
    return res.status(500).json({ error: 'Database connection error while loading researcher profile.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user || !req.profile) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const isBootstrappedAdmin =
    req.user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
    req.user.email_verified === true;

  if (req.profile.role !== 'ADMIN' && !isBootstrappedAdmin) {
    return res.status(403).json({
      error: 'Access Denied: Administrator privileges are required.',
    });
  }

  next();
};
