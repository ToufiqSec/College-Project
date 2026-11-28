import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../integrations/firebase/client';
import { UserSettingsDoc } from '../types/edna';

export interface FirestoreUserProfileInput {
  uid: string;
  fullName: string;
  email: string;
  institution?: string;
  researchField?: string;
  country?: string;
}

export async function ensureFirestoreUserProfile(
  input: FirestoreUserProfileInput
): Promise<void> {
  const path = `users/${input.uid}`;
  const ref = doc(db, 'users', input.uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: input.uid,
        fullName: input.fullName.slice(0, 120),
        email: input.email.slice(0, 160),
        ...(input.institution ? { institution: input.institution.slice(0, 160) } : {}),
        ...(input.researchField ? { researchField: input.researchField.slice(0, 120) } : {}),
        ...(input.country ? { country: input.country.slice(0, 100) } : {}),
        role: 'USER',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    // Non-fatal during unverified initial signup; verified users have full Firestore rules access
    console.warn('Firestore profile sync warning:', error);
    if (error instanceof Error && error.message.includes('insufficient permissions')) {
      // Only surface via structured logger if user is verified
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateFirestoreUserProfile(
  uid: string,
  updates: {
    fullName: string;
    institution?: string;
    researchField?: string;
    country?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      fullName: updates.fullName.slice(0, 120),
      institution: (updates.institution || '').slice(0, 160),
      researchField: (updates.researchField || '').slice(0, 120),
      country: (updates.country || '').slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getFirestoreUserSettings(uid: string): Promise<UserSettingsDoc> {
  const path = `user_settings/${uid}`;
  const ref = doc(db, 'user_settings', uid);
  const defaults: UserSettingsDoc = {
    uid,
    defaultMarker: 'COI',
    defaultDatabase: 'BOLD Systems',
    emailNotifications: true,
    compactTables: false,
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserSettingsDoc;
    }
    await setDoc(ref, {
      ...defaults,
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    console.warn('Firestore settings read warning:', error);
    return defaults;
  }
}

export async function saveFirestoreUserSettings(
  uid: string,
  settings: Omit<UserSettingsDoc, 'uid' | 'updatedAt'>
): Promise<void> {
  const path = `user_settings/${uid}`;
  const ref = doc(db, 'user_settings', uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        ...settings,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...settings,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFirestoreUserDocs(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'user_settings', uid));
  } catch (error) {
    console.warn('Could not remove Firestore user_settings doc:', error);
  }
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    console.warn('Could not remove Firestore users doc:', error);
  }
}
