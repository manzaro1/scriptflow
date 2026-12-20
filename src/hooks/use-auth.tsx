import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { desktopAPI, type AuthUser } from '@/lib/desktop-api';

interface AuthContextType {
  user: any | null;
  isAuthenticated: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (userData: any) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        const stored = await desktopAPI.getStoredAuth();
        if (stored) {
          setUser(stored.user);
        }
      } catch {
        // no stored auth
      }
      try {
        const token = localStorage.getItem('auth_token');
        if (token) {
          const { api } = await import('@/lib/api');
          const data: any = await api.fetch('/api/auth/user').then((r: Response) => r.ok ? r.json() : null).catch(() => null);
          if (data?.user) {
            setUser(data.user);
            localStorage.setItem('auth_user', JSON.stringify(data.user));
          }
        }
      } catch {
        // session check is best-effort
      }
      setLoading(false);
    };
    init();
  }, []);

  const signIn = async (email: string, password: string) => {
    const res = await desktopAPI.login({ email, password });
    setUser(res.user);
  };

  const signUp = async (email: string, password: string) => {
    const res = await desktopAPI.register({ email, password, name: email });
    setUser(res.user);
  };

  const signInWithGoogle = async (credential: string) => {
    // Google auth requires server; fall back to api
    const { api } = await import('@/lib/api');
    const data = await api.signInWithGoogle(credential);
    setUser(data.user);
  };

  const signOut = async () => {
    await desktopAPI.logout();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const valid = await desktopAPI.validateToken();
      if (!valid) {
        setUser(null);
        return;
      }
      const stored = await desktopAPI.getStoredAuth();
      if (stored) setUser(stored.user);
    } catch {
      setUser(null);
    }
  };

  const updateUser = (userData: any) => {
    setUser(userData);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        loading,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
