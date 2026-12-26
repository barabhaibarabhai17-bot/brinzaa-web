"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  auth,
  googleProvider,
  verifyFirestoreConnection,
} from "@/lib/firebase";

export type VerifiedRole = "admin" | "customer" | null;

export interface ServerVerifiedUser {
  id: string;
  email: string;
  emailVerified: boolean;
  full_name: string;
  phone: string;
  picture?: string;
  role: "admin" | "customer";
  created_at: string;
}

interface SessionSyncResult {
  user: ServerVerifiedUser | null;
  sessionCookieSet: boolean;
  warning?: string;
}

interface FirebaseContextValue {
  firebaseUser: User | null;
  serverUser: ServerVerifiedUser | null;
  authReady: boolean;
  isFirebaseAdmin: boolean;
  verifiedRole: VerifiedRole;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  getAuthHeaders: (extra?: Record<string, string>) => Promise<Record<string, string>>;
  syncServerSession: (userOverride?: User | null) => Promise<SessionSyncResult>;
  signInWithGoogle: () => Promise<User | null>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  registerWithEmail: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<User>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutFirebase: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  firebaseUser: null,
  serverUser: null,
  authReady: false,
  isFirebaseAdmin: false,
  verifiedRole: null,
  getIdToken: async () => null,
  getAuthHeaders: async (extra) => ({ ...(extra || {}) }),
  syncServerSession: async () => ({ user: null, sessionCookieSet: false }),
  signInWithGoogle: async () => null,
  signInWithEmail: async () => {
    throw new Error("Firebase auth not initialized.");
  },
  registerWithEmail: async () => {
    throw new Error("Firebase auth not initialized.");
  },
  sendPasswordReset: async () => {},
  signOutFirebase: async () => {},
});

/**
 * Translates Firebase Auth error codes into clear, safe user-facing messages
 * without leaking internal configuration or account existence details.
 */
export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Password must be at least 6 characters long (8+ recommended).";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before completing authentication.";
    case "auth/popup-blocked":
      return "Pop-up blocked by browser. Please allow pop-ups and try again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not yet enabled in Firebase Console. Please enable it under Authentication → Sign-in method or use Google Sign-In.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized for sign-in in Firebase Console. Add brinzaa.com to Authorized Domains.";
    case "auth/network-request-failed":
      return "Network error while contacting authentication service. Please try again.";
    default:
      return error instanceof Error
        ? error.message.replace(/^Firebase:\s*/i, "")
        : "Authentication failed. Please try again.";
  }
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [serverUser, setServerUser] = useState<ServerVerifiedUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const syncServerSession = useCallback(
    async (userOverride?: User | null): Promise<SessionSyncResult> => {
      const targetUser = userOverride === undefined ? auth.currentUser : userOverride;
      if (!targetUser) {
        setServerUser(null);
        return { user: null, sessionCookieSet: false };
      }

      try {
        const idToken = await targetUser.getIdToken();
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ idToken }),
        });

        if (!res.ok) {
          setServerUser(null);
          return { user: null, sessionCookieSet: false };
        }

        const data = (await res.json()) as {
          user?: ServerVerifiedUser | null;
          sessionCookieSet?: boolean;
          warning?: string;
        };

        const verifiedUser = data.user || null;
        setServerUser(verifiedUser);
        return {
          user: verifiedUser,
          sessionCookieSet: Boolean(data.sessionCookieSet),
          warning: data.warning,
        };
      } catch {
        setServerUser(null);
        return { user: null, sessionCookieSet: false };
      }
    },
    []
  );

  useEffect(() => {
    void verifyFirestoreConnection();
    // Explicit browser persistence (IndexedDB-first in Firebase Auth SDK)
    void setPersistence(auth, browserLocalPersistence).catch(() => {});

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setServerUser(null);
        setAuthReady(true);
        return;
      }

      // Role is ALWAYS resolved by the server — never trusted from client state.
      await syncServerSession(user);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [syncServerSession]);

  const getIdToken = useCallback(
    async (forceRefresh = false): Promise<string | null> => {
      const user = auth.currentUser;
      if (!user) return null;
      try {
        return await user.getIdToken(forceRefresh);
      } catch {
        return null;
      }
    },
    []
  );

  const getAuthHeaders = useCallback(
    async (
      extra: Record<string, string> = {}
    ): Promise<Record<string, string>> => {
      const token = await getIdToken();
      if (!token) return { ...extra };
      return {
        ...extra,
        Authorization: `Bearer ${token}`,
      };
    },
    [getIdToken]
  );

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    const result = await signInWithPopup(auth, googleProvider);
    await syncServerSession(result.user);
    return result.user;
  }, [syncServerSession]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User> => {
      const result = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      await syncServerSession(result.user);
      return result.user;
    },
    [syncServerSession]
  );

  const registerWithEmail = useCallback(
    async (
      email: string,
      password: string,
      fullName: string
    ): Promise<User> => {
      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      if (fullName.trim()) {
        await updateProfile(result.user, { displayName: fullName.trim() });
        await result.user.reload();
      }
      // Best-effort verification email so customer email is confirmed
      void sendEmailVerification(result.user).catch(() => {});
      await result.user.getIdToken(true);
      await syncServerSession(result.user);
      return result.user;
    },
    [syncServerSession]
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const signOutFirebase = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Proceed with client sign-out even if server logout call fails offline
    }
    setServerUser(null);
    await signOut(auth);
  }, []);

  const verifiedRole: VerifiedRole = serverUser?.role ?? null;
  const isFirebaseAdmin = verifiedRole === "admin";

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        serverUser,
        authReady,
        isFirebaseAdmin,
        verifiedRole,
        getIdToken,
        getAuthHeaders,
        syncServerSession,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        signOutFirebase,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  return useContext(FirebaseContext);
}
