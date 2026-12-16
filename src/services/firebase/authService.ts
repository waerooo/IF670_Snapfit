import {
  createUserWithEmailAndPassword as firebaseCreateUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword as firebaseSignInWithEmailAndPassword,
  signOut as firebaseSignOut,
  deleteUser as firebaseDeleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from '@react-native-firebase/auth';
import type { User } from '@react-native-firebase/auth';
import { deleteUserData } from './databaseService';
import { devWarn } from '../../utils/devLog';

type AuthModule = ReturnType<typeof getAuth>;

let authInstance: AuthModule | null = null;

function getAuthSafe(): AuthModule | null {
  if (!authInstance) {
    try {
      authInstance = getAuth();
    } catch (e) {
      devWarn('[authService] Firebase Auth native module not ready:', e);
      return null;
    }
  }
  return authInstance;
}

export function observeAuthState(
  onUserChanged: (user: User | null) => void,
): () => void {
  try {
    const auth = getAuthSafe();
    if (!auth) {
      onUserChanged(null);
      return () => {};
    }
    return onAuthStateChanged(auth, onUserChanged);
  } catch (err) {
    devWarn('[authService] observeAuthState error:', err);
    onUserChanged(null);
    return () => {};
  }
}

export function signInWithEmailAndPassword(email: string, password: string) {
  const auth = getAuthSafe();
  if (!auth) {
    throw new Error('Firebase Auth native module is not ready. Please rebuild the app.');
  }
  return firebaseSignInWithEmailAndPassword(auth, email, password);
}

export function createUserWithEmailAndPassword(email: string, password: string) {
  const auth = getAuthSafe();
  if (!auth) {
    throw new Error('Firebase Auth native module is not ready. Please rebuild the app.');
  }
  return firebaseCreateUserWithEmailAndPassword(auth, email, password);
}

export function signOut() {
  const auth = getAuthSafe();
  if (!auth) {
    return Promise.resolve();
  }
  return firebaseSignOut(auth);
}

export async function deleteUser(password: string) {
  const auth = getAuthSafe();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('No user is signed in.');
  }
  if (!user.email) {
    throw new Error('Account cannot be reauthenticated');
  }

  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);

  try {
    await deleteUserData(user.uid);
  } catch (err) {
    devWarn('[authService] deleteUserData cleanup warning:', err);
  }
  await firebaseDeleteUser(user);
}

export async function deleteData() {
  const user = getAuthSafe()?.currentUser;
  if (!user) {
    throw new Error('No user is signed in.');
  }
  return await deleteUserData(user.uid);
}
