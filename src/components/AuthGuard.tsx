"use client";

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from 'lucide-react';

interface AuthGuardProps {
  children: React.ReactNode;
}

const AuthGuard = ({ children }: AuthGuardProps) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  // Allow access to profile-setup even if profile not complete
  if (user && !user.profile_complete && location.pathname !== '/profile-setup') {
    const seenKey = `sf_profile_setup_seen_${user.id}`;
    const alreadySeen = localStorage.getItem(seenKey);
    if (!alreadySeen) {
      localStorage.setItem(seenKey, '1');
      const redirect = encodeURIComponent(location.pathname + location.search);
      return <Navigate to={`/profile-setup?redirect=${redirect}`} replace />;
    }
    // Seen once already: let the user through; an in-app notification reminds them
  }

  return <>{children}</>;
};

export default AuthGuard;
