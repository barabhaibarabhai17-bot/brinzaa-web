"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import {
  auth,
  db,
  googleProvider,
  verifyFirestoreConnection,
} from "@/lib/firebase";

const BOOTSTRAPPED_ADMIN_EMAIL = "barabhaibarabhai17@gmail.com";

interface FirebaseContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isFirebaseAdmin: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOutFirebase: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  firebaseUser: null,
  authReady: false,
  isFirebaseAdmin: false,
  signInWithGoogle: async () => null,
  signOutFirebase: async () => {},
});

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);

  useEffect(() => {
    void verifyFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }

      if (
        user.emailVerified &&
        user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
      ) {
        setIsFirebaseAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const snap = await getDoc(doc(db, "admins", user.uid));
        setIsFirebaseAdmin(snap.exists() && user.emailVerified);
      } catch {
        setIsFirebaseAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  }, []);

  const signOutFirebase = useCallback(async () => {
    await signOut(auth);
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        authReady,
        isFirebaseAdmin,
        signInWithGoogle,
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
