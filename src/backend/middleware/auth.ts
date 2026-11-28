import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../../integrations/firebase/admin.ts';
import { db } from '../../db/index.ts';
import { userProfiles } from '../../db/schema.ts';

const BOOTSTRAPPED_ADMIN_EMAIL = 'toufiq2006ahmed@gmail.com';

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
  user?: DecodedIdToken;
  profile?: AuthUserProfile;
}

export async function syncOrFetchProfile(
  decoded: DecodedIdToken,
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

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;

    const profile = await syncOrFetchProfile(decoded);
    if (profile.status === 'suspended') {
      return res.status(403).json({
        error: 'This researcher account has been suspended by an administrator.',
      });
    }

    req.profile = profile;
    next();
  } catch (err) {
    console.error('Firebase token verification error:', err);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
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
