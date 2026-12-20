/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, createContext, useContext, useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'magymaina2013@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckPromise: Promise<'online' | 'offline'> | null = null;
export function testConnection(): Promise<'online' | 'offline'> {
  if (connectionCheckPromise) return connectionCheckPromise;
  connectionCheckPromise = (async () => {
    try {
      await Promise.race([
        getDocFromServer(doc(db, 'test', 'connection')),
        new Promise((_, reject) =>
          window.setTimeout(() => reject(new Error('Connection probe timeout')), 3500)
        ),
      ]);
      return 'online';
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
        return 'offline';
      }
      return 'online';
    }
  })();
  return connectionCheckPromise;
}

export interface FirebaseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  isVerified: boolean;
  isBootstrappedAdmin: boolean;
  connectionStatus: 'checking' | 'online' | 'offline';
  signInWithGoogle: () => Promise<User>;
  signOutGoogle: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  authReady: false,
  firebaseUser: null,
  isVerified: false,
  isBootstrappedAdmin: false,
  connectionStatus: 'checking',
  signInWithGoogle: async () => {
    throw new Error('FirebaseProvider not mounted');
  },
  signOutGoogle: async () => {},
});

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    let active = true;
    void testConnection().then((status) => {
      if (active) setConnectionStatus(status);
    });
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async (): Promise<User> => {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  };

  const signOutGoogle = async (): Promise<void> => {
    await signOut(auth);
  };

  const isVerified = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isBootstrappedAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );

  return React.createElement(
    FirebaseContext.Provider,
    {
      value: {
        authReady,
        firebaseUser,
        isVerified,
        isBootstrappedAdmin,
        connectionStatus,
        signInWithGoogle,
        signOutGoogle,
      },
    },
    children
  );
};

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as FirestoreErrorInfo;
        if (parsed && parsed.operationType && parsed.error) {
          friendly = `Cloud database (${parsed.operationType} on ${parsed.path || 'unknown'}) reported: ${parsed.error}`;
        }
      } catch {
        // Not structured JSON error
      }

      return React.createElement(
        'div',
        {
          className:
            'min-h-screen w-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 font-mono',
        },
        React.createElement(
          'div',
          {
            className:
              'max-w-lg w-full bg-slate-900 border-2 border-rose-500/60 rounded-2xl p-6 shadow-2xl flex flex-col gap-4',
          },
          React.createElement(
            'h2',
            { className: 'text-xl font-black text-rose-400 uppercase tracking-wider' },
            'Cloud Service Recovery'
          ),
          React.createElement(
            'p',
            { className: 'text-xs text-slate-300 leading-relaxed break-words' },
            friendly
          ),
          React.createElement(
            'button',
            {
              onClick: () => window.location.reload(),
              className:
                'py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer',
            },
            'Reload Application'
          )
        )
      );
    }

    return this.props.children;
  }
}
