import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';

const NotFound = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="w-full max-w-xl rounded-3xl border border-border bg-surface-muted/90 p-10 text-center shadow-2xl shadow-canvas/40">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-info/10 text-info ring-1 ring-info/30">
          <span className="text-4xl font-bold">404</span>
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-info/90">
          Page not found
        </p>
        <h1 className="text-3xl font-bold text-content">This page does not exist.</h1>
        <p className="mt-4 text-sm leading-7 text-content-muted">
          The link you followed may be broken, or the page may have been moved.
        </p>

        <div className="mt-8 flex justify-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-info px-5 py-3 text-sm font-semibold text-inverse transition-colors duration-150 ease-out hover:bg-info-hover"
          >
            <Home className="h-4 w-4" />
            Go to dashboard
          </Link>

          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-content transition-colors duration-150 ease-out hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" />
            Go back
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
