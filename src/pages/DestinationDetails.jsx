import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Globe,
  Home,
  Hotel,
  MapPin,
  Package,
  Pencil,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react';
import MediaPreviewModal from '../component/common/MediaPreviewModal';
import { apiCall, handleApiError } from '../utils/apiCall';

const formatDate = (value) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const DestinationDetails = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { destinationId } = useParams();
  const destinationFromState = location.state?.destination;
  const initialDestination = destinationFromState?.id === destinationId ? destinationFromState : null;
  const [destination, setDestination] = useState(initialDestination);
  const [loading, setLoading] = useState(!initialDestination);
  const [loadError, setLoadError] = useState('');

  const loadDestination = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await apiCall(`/api/v1/admin/destinations/${destinationId}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.data) {
        throw new Error(payload?.message || payload?.detail || 'Unable to load this destination.');
      }
      setDestination(payload.data);
    } catch (error) {
      setLoadError(error?.message || 'Unable to load this destination.');
      handleApiError(error, 'Unable to load this destination.');
    } finally {
      setLoading(false);
    }
  }, [destinationId]);

  useEffect(() => {
    loadDestination();
  }, [loadDestination]);

  const viewLinkedRecords = (type) => {
    const route = type === 'hotel' ? '/hotels' : '/tour-packages';
    const params = new URLSearchParams({ destination_id: destination.id });
    navigate(`${route}?${params.toString()}`);
  };

  if (loading && !destination) {
    return (
      <div className="flex min-h-72 items-center justify-center rounded-2xl border border-border bg-surface">
        <div className="flex items-center gap-3 text-sm font-medium text-content-muted">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          Loading destination details...
        </div>
      </div>
    );
  }

  if (!destination) {
    return (
      <div className="rounded-2xl border border-danger/30 bg-danger-soft p-6">
        <h1 className="text-lg font-semibold text-danger">Destination unavailable</h1>
        <p className="mt-1 text-sm text-content-muted">{loadError || 'This destination could not be found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/destinations')}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-surface px-4 text-sm font-semibold text-content transition hover:bg-surface-muted"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to destinations
        </button>
      </div>
    );
  }

  const isActive = destination.is_active !== false;
  const isDomestic = destination.is_domestic !== false;
  const editDestination = () => {
    navigate(`/destinations/${destination.id}/edit`, { state: { destination } });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/destinations')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-content-muted transition hover:bg-surface-muted"
            aria-label="Back to destinations"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Destination profile</p>
            <h1 className="mt-1 truncate text-2xl font-bold tracking-tight text-content sm:text-3xl">
              {destination.name || 'Destination details'}
            </h1>
            <p className="mt-1 truncate text-sm text-content-subtle">
              {destination.country || 'Country not specified'}
              {destination.slug ? ` · /${destination.slug}` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={loadDestination}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-content-muted transition hover:bg-surface-muted disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={editDestination}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-inverse transition hover:bg-primary-hover"
          >
            <Pencil className="h-4 w-4" />
            Edit destination
          </button>
        </div>
      </header>

      {loadError && (
        <p role="status" className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
          Could not refresh the latest details. Showing the last available information.
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <section className="overflow-hidden p-4 rounded-2xl border border-border bg-surface shadow-sm">
          {destination.image_url ? (
            <MediaPreviewModal
              src={destination.image_url}
              alt={destination.image_alt || destination.name || 'Destination image'}
              type="image"
              thumbnailClassName="h-56 w-full object-cover sm:h-72"
              className="block w-full rounded-none"
            />
          ) : (
            <div className="flex h-56 items-center justify-center bg-surface-muted text-content-subtle sm:h-72">
              <div className="text-center">
                <MapPin className="mx-auto h-8 w-8" />
                <p className="mt-2 text-sm font-medium">No destination image added</p>
              </div>
            </div>
          )}

          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${isActive ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}>
                {isActive ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {isActive ? 'Active' : 'Inactive'}
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${isDomestic ? 'bg-info-soft text-info' : 'bg-primary-soft text-primary'}`}>
                {isDomestic ? <Home className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                {isDomestic ? 'Domestic' : 'International'}
              </span>
              {destination.is_featured && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">
                  <Star className="h-3.5 w-3.5" />
                  Featured
                </span>
              )}
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight text-content sm:text-2xl">{destination.name}</h2>
              {destination.slug && <p className="mt-1 text-sm text-content-subtle">/{destination.slug}</p>}
            </div>

            <div className="border-t border-border pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-content-subtle">About this destination</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-content-muted">
                {destination.description || 'No description has been added for this destination yet.'}
              </p>
            </div>
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-content">Linked listings</h2>
              <p className="mt-1 text-sm text-content-subtle">Records currently associated with this destination.</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => viewLinkedRecords('hotel')}
                className="rounded-xl border border-border bg-surface-muted/40 p-4 text-left transition hover:border-primary/40 hover:bg-primary-soft/30"
              >
                <Hotel className="h-5 w-5 text-primary" />
                <p className="mt-3 text-2xl font-bold text-content">{Number(destination.hotel_count || 0)}</p>
                <p className="mt-0.5 text-xs font-medium text-content-subtle">Hotels</p>
              </button>
              <button
                type="button"
                onClick={() => viewLinkedRecords('tour')}
                className="rounded-xl border border-border bg-surface-muted/40 p-4 text-left transition hover:border-primary/40 hover:bg-primary-soft/30"
              >
                <Package className="h-5 w-5 text-primary" />
                <p className="mt-3 text-2xl font-bold text-content">{Number(destination.tour_package_count || 0)}</p>
                <p className="mt-0.5 text-xs font-medium text-content-subtle">Tour packages</p>
              </button>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-content">Destination information</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-medium text-content-subtle">Country</p>
                  <p className="mt-0.5 text-sm font-semibold text-content">{destination.country || 'Not specified'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-medium text-content-subtle">Created</p>
                  <p className="mt-0.5 text-sm font-semibold text-content">{formatDate(destination.created_at)}</p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-content">Image accessibility</h2>
            <p className="mt-1 text-sm text-content-subtle">Alternative text used by assistive technology.</p>
            <p className="mt-3 rounded-xl bg-surface-muted px-3 py-3 text-sm leading-5 text-content-muted">
              {destination.image_alt || 'No alt text has been added.'}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default DestinationDetails;
