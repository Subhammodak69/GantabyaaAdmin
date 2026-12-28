import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ServerUnavailable from '../pages/ServerUnavailable';

const ProtectedRoute = () => {
  const { user, loading, authError } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas px-4" role="status" aria-live="polite" aria-busy="true">
        <div className="w-full max-w-md space-y-3">
          <span className="sr-only">Loading admin workspace…</span>
          <div className="h-8 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-48 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  if (authError === 'server-unavailable') {
    return <ServerUnavailable />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
