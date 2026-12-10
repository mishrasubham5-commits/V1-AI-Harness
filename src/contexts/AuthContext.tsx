import React, { createContext, useContext, useEffect, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { ProviderId, ThemeMode } from '../types/workspace';
import { useTheme } from './ThemeContext';

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  defaultProvider: ProviderId;
  defaultModel: string;
  theme: ThemeMode;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfileData | null;
  authReady: boolean;
  authError: string;
  isDemoMode: boolean;
  gmailAccessToken: string | null;
  gmailConnectedEmail: string | null;
  gmailConnecting: boolean;
  gmailError: string;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  connectGmail: (emailHint?: string) => Promise<string | null>;
  disconnectGmail: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserDefaults: (updates: Partial<Pick<UserProfileData, 'defaultProvider' | 'defaultModel' | 'theme'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const message = err instanceof Error ? err.message : String(err || 'Google sign-in failed.');
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain')) {
    return `Firebase rejected sign-in from "${host}" (auth/unauthorized-domain). Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains, or re-provision Firebase for this app.`;
  }
  if (code === 'auth/popup-blocked' || message.includes('auth/popup-blocked')) {
    return 'Google Sign-In popup was blocked by your browser. Allow popups for this site or open the app in a new browser tab and try again.';
  }
  if (code === 'auth/operation-not-allowed' || message.includes('auth/operation-not-allowed')) {
    return 'Google Sign-In is disabled on the Firebase project. Enable Google under Firebase Console -> Authentication -> Sign-in method.';
  }
  if (message.includes('requests-from-referer') || message.includes('referer')) {
    return `Firebase API key blocked requests from "${host || 'this origin'}". Check API key HTTP referrer restrictions in Google Cloud Console.`;
  }
  if (code === 'auth/network-request-failed' || message.includes('auth/network-request-failed')) {
    return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
  }
  return message;
}

function formatFirestoreProfileError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
    return 'Signed in with Google, but Firestore denied access to your user profile (Missing or insufficient permissions). Deploy the updated firestore.rules to your Firebase project and verify your account email is verified.';
  }
  if (msg.includes('the client is offline') || msg.includes('unavailable')) {
    return 'Signed in with Google, but Firestore appears offline or unreachable. Verify your firebase-applet-config.json database ID and network connection.';
  }
  if (msg.includes('Quota exceeded') || msg.includes('resource-exhausted')) {
    return 'Firestore daily free-tier quota exceeded. Quota resets at midnight Pacific Time.';
  }
  return 'Unable to load or initialize your workspace profile in Firestore.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isDemoMode, setIsDemoMode] = useState(false);

  // In-memory only OAuth access token for Gmail (never persisted to localStorage/sessionStorage)
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(null);
  const [gmailConnectedEmail, setGmailConnectedEmail] = useState<string | null>(null);
  const [gmailConnecting, setGmailConnecting] = useState(false);
  const [gmailError, setGmailError] = useState('');

  const { setTheme } = useTheme();

  useEffect(() => {
    let activeSequence = 0;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const seq = ++activeSequence;

      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setGmailAccessToken(null);
        setGmailConnectedEmail(null);
        setAuthReady(true);
        return;
      }

      if (firebaseUser.emailVerified === false) {
        setAuthError('A verified Google account email address is required to access the workspace.');
        setUser(null);
        setProfile(null);
        setAuthReady(true);
        await signOut(auth).catch(() => {});
        return;
      }

      setAuthReady(false);
      setAuthError('');
      setIsDemoMode(false);

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(userRef);
        if (seq !== activeSequence) return;

        if (!snap.exists()) {
          const resolvedEmail =
            firebaseUser.email?.trim() ||
            firebaseUser.providerData?.find((p) => p?.email)?.email?.trim() ||
            '';
          if (!resolvedEmail) {
            throw new Error('Google account did not return a verified email address.');
          }

          const newProfile: UserProfileData = {
            uid: firebaseUser.uid,
            email: resolvedEmail.slice(0, 320),
            displayName: (firebaseUser.displayName || 'Workspace User').slice(0, 120),
            ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL.slice(0, 500) } : {}),
            defaultProvider: 'gemini',
            defaultModel: 'gemini-4-hydrogen',
            theme: 'dark',
          };

          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const prefRef = doc(db, 'users', firebaseUser.uid, 'preferences', 'global');
          const prefSnap = await getDoc(prefRef).catch(() => null);
          if (!prefSnap || !prefSnap.exists()) {
            await setDoc(prefRef, {
              ownerId: firebaseUser.uid,
              aboutYou: '',
              communicationStyle: '',
              responseFormat: '',
              aiRole: '',
              additionalInstructions: '',
              updatedAt: serverTimestamp(),
            });
          }

          if (seq !== activeSequence) return;
          setProfile(newProfile);
          setTheme('dark');
        } else {
          const data = snap.data() as UserProfileData;
          setProfile(data);
          setTheme(data.theme === 'light' ? 'light' : 'dark');
        }

        setUser(firebaseUser);
      } catch (err) {
        if (seq !== activeSequence) return;
        try {
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
        } catch {
          setAuthError(formatFirestoreProfileError(err));
        }
        setUser(null);
        setProfile(null);
        await signOut(auth).catch(() => {});
      } finally {
        if (seq === activeSequence) {
          setAuthReady(true);
        }
      }
    });

    return unsubscribe;
  }, [setTheme]);

  const signInWithGoogle = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setIsDemoMode(false);
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const enterDemoMode = () => {
    setAuthError('');
    setIsDemoMode(true);
  };

  const exitDemoMode = () => {
    setIsDemoMode(false);
    setAuthError('');
  };

  const connectGmail = async (emailHint?: string): Promise<string | null> => {
    if (isDemoMode || !auth.currentUser) {
      setGmailError('Sign in with Google to connect a live Gmail account.');
      return null;
    }
    setGmailConnecting(true);
    setGmailError('');
    try {
      const gmailProvider = new GoogleAuthProvider();
      for (const scope of GMAIL_SCOPES) {
        gmailProvider.addScope(scope);
      }
      const trimmedHint = emailHint?.trim();
      gmailProvider.setCustomParameters({
        prompt: 'consent select_account',
        ...(trimmedHint ? { login_hint: trimmedHint } : {}),
      });

      const result = await signInWithPopup(auth, gmailProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      if (!token) {
        throw new Error('Could not obtain Gmail read-only access token. Please try again and grant Gmail access.');
      }

      // Verify profile email directly via Gmail API
      const profileRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!profileRes.ok) {
        throw new Error('Gmail permission was not granted for read-only inbox access.');
      }
      const profileData = (await profileRes.json()) as { emailAddress?: string };
      const resolvedEmail = profileData.emailAddress || trimmedHint || result.user.email || 'Connected Gmail';

      setGmailAccessToken(token);
      setGmailConnectedEmail(resolvedEmail);
      return token;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect Gmail.';
      if (!msg.includes('popup-closed-by-user')) {
        setGmailError(msg);
      }
      return null;
    } finally {
      setGmailConnecting(false);
    }
  };

  const disconnectGmail = async () => {
    const token = gmailAccessToken;
    setGmailAccessToken(null);
    setGmailConnectedEmail(null);
    setGmailError('');
    if (token) {
      try {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-type': 'application/x-www-form-urlencoded' },
        });
      } catch {
        // Best-effort revocation
      }
    }
  };

  const logout = async () => {
    setGmailAccessToken(null);
    setGmailConnectedEmail(null);
    setIsDemoMode(false);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const updateUserDefaults = async (
    updates: Partial<Pick<UserProfileData, 'defaultProvider' | 'defaultModel' | 'theme'>>
  ) => {
    if (!user || isDemoMode) return;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authError,
        isDemoMode,
        gmailAccessToken,
        gmailConnectedEmail,
        gmailConnecting,
        gmailError,
        signInWithGoogle,
        enterDemoMode,
        exitDemoMode,
        connectGmail,
        disconnectGmail,
        logout,
        updateUserDefaults,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
