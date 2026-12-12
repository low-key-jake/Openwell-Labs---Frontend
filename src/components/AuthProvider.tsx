'use client';

/**
 * Sign-in has been removed from OPENWELL LABS: everyone works in a local
 * guest session. The context keeps its old shape so the workspace
 * components that read it continue to work unchanged.
 */

import React, { createContext, useContext } from 'react';
import type { User } from 'firebase/auth';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  plan: string;
  planExpiresAt: Date | null;
  role: string;
  testQuotaMode: string | null;
}

const GUEST: AuthContextType = {
  user: null,
  loading: false,
  plan: 'free',
  planExpiresAt: null,
  role: 'USER',
  testQuotaMode: null,
};

const AuthContext = createContext<AuthContextType>(GUEST);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <AuthContext.Provider value={GUEST}>{children}</AuthContext.Provider>;
}
