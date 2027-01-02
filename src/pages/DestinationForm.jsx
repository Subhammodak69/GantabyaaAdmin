import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Globe, Home, LoaderCircle, Star } from 'lucide-react';
import DragDropUpload from '../component/common/DragDropUpload';
import { apiCall, handleApiError } from '../utils/apiCall';

const defaultForm = {
  name: '',
  slug: '',
  country: '',
  description: '',
  image_url: '',
  image_alt: '',
  is_domestic: true,
  is_featured: false,
};

const formFromDestination = (destination) => ({
  name: destination?.name || '',
  slug: destination?.slug || '',
  country: destination?.country || '',
  description: destination?.description || '',
  image_url: destination?.image_url || '',
  image_alt: destination?.image_alt || '',
  is_domestic: destination?.is_domestic !== false,
  is_featured: Boolean(destination?.is_featured),
});

const DestinationForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { destinationId } = useParams();
  const destinationFromState = location.state?.destination;
  const isEditing = Boolean(destinationId);
  const [formState, setFormState] = useState(defaultForm);
  const [initialFormState, setInitialFormState] = useState(null);
  const [loadingDestination, setLoadingDestination] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    if (!destinationId) {
      setFormState(defaultForm);
      setInitialFormState(null);
      setLoadingDestination(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    if (destinationFromState?.id === destinationId) {
      const destinationForm = formFromDestination(destinationFromState);
      setFormState(destinationForm);
      setInitialFormState(destinationForm);
      setLoadingDestination(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    const loadDestination = async () => {
      setLoadingDestination(true);
      setLoadError('');
      try {
        const response = await apiCall(`/api/v1/admin/destinations/${destinationId}`, 'GET');
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload?.data) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load this destination.');
        }
        if (isMounted) {
          const destinationForm = formFromDestination(payload.data);
          setFormState(destinationForm);
          setInitialFormState(destinationForm);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error?.message || 'Unable to load this destination.');
          handleApiError(error, 'Unable to load this destination.');
        }
      } finally {
        if (isMounted) setLoadingDestination(false);
      }
    };

    loadDestination();
    return () => {
      isMounted = false;
    };
  }, [destinationId, destinationFromState]);

  const hasChanges = useMemo(
    () => !initialFormState || JSON.stringify(formState) !== JSON.stringify(initialFormState),
    [formState, initialFormState]
  );

  const handleFieldChange = (field, value) => {
    setFormState((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: formState.name,
        slug: formState.slug,
        country: formState.country,
        description: formState.description,
        image_url: formState.image_url,
        image_alt: formState.image_alt,
        is_domestic: Boolean(formState.is_domestic),
        is_featured: Boolean(formState.is_featured),
      };
      const endpoint = isEditing
        ? `/api/v1/admin/destinations/${destinationId}`
        : '/api/v1/admin/destinations';
      const response = await apiCall(endpoint, isEditing ? 'PATCH' : 'POST', payload);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save destination.');
      }

      toast.success(
        result?.message || (isEditing ? 'Destination updated successfully' : 'Destination created successfully')
      );
      navigate('/destinations');
    } catch (error) {
      handleApiError(error, isEditing ? 'Unable to update destination' : 'Unable to create destination');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content outline-none transition placeholder:text-content-subtle focus:border-success focus:ring-2 focus:ring-success/15';
  const labelClass = 'mb-1.5 block text-sm font-medium text-content-muted';

  return (
    <div className={`mx-auto w-full space-y-6 ${isEditing && hasChanges ? 'pb-56' : 'pb-10'}`}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate('/destinations')}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-content-muted transition hover:bg-surface-muted"
          aria-label="Back to destinations"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Destination catalog</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-content sm:text-3xl">
            {isEditing ? 'Edit destination' : 'Add a destination'}
          </h1>
          <p className="mt-1 text-sm text-content-subtle">
            {isEditing
              ? 'Update the location details, image, and discovery settings.'
              : 'Add a destination to your travel catalog.'}
          </p>
        </div>
      </header>

      {loadingDestination ? (
        <div className="flex min-h-56 items-center justify-center rounded-2xl border border-border bg-surface">
          <div className="flex items-center gap-3 text-sm font-medium text-content-muted">
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
            Loading destination...
          </div>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-5">
          <p className="font-semibold text-danger">Destination could not be loaded</p>
          <p className="mt-1 text-sm text-content-muted">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate('/destinations')}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-surface px-4 text-sm font-semibold text-content transition hover:bg-surface-muted"
          >
            Back to destinations
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="space-y-5">
              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Destination details</h2>
                  <p className="mt-1 text-sm text-content-subtle">Add the public name and location used across the site.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="destination-name">
                      Name <span className="text-danger">*</span>
                    </label>
                    <input
                      id="destination-name"
                      value={formState.name}
                      onChange={(event) => handleFieldChange('name', event.target.value)}
                      className={inputClass}
                      placeholder="e.g. Darjeeling"
                      autoComplete="off"
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="destination-slug">
                      Slug <span className="text-danger">*</span>
                    </label>
                    <input
                      id="destination-slug"
                      value={formState.slug}
                      onChange={(event) => handleFieldChange('slug', event.target.value)}
                      className={inputClass}
                      placeholder="darjeeling"
                      autoComplete="off"
                      required
                    />
                    <p className="mt-1.5 text-xs text-content-subtle">Used in the destination URL.</p>
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="destination-country">
                      Country <span className="text-danger">*</span>
                    </label>
                    <input
                      id="destination-country"
                      value={formState.country}
                      onChange={(event) => handleFieldChange('country', event.target.value)}
                      className={inputClass}
                      placeholder="e.g. India"
                      autoComplete="country-name"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="destination-description">Description</label>
                  <textarea
                    id="destination-description"
                    value={formState.description}
                    onChange={(event) => handleFieldChange('description', event.target.value)}
                    rows={4}
                    className={`${inputClass} min-h-28 resize-y`}
                    placeholder="Share a short introduction to this destination..."
                  />
                  <p className="mt-1.5 text-xs text-content-subtle">A concise summary works best for visitors.</p>
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Destination type</h2>
                  <p className="mt-1 text-sm text-content-subtle">Choose how this destination is categorized and promoted.</p>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${formState.is_domestic ? 'border-success/50 bg-success-soft/40' : 'border-border hover:bg-surface-muted'}`}>
                    <input
                      type="checkbox"
                      checked={formState.is_domestic}
                      onChange={(event) => handleFieldChange('is_domestic', event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-border-strong text-success focus:ring-success"
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-content"><Home className="h-4 w-4 text-success" />Domestic</span>
                      <span className="mt-1 block text-xs leading-5 text-content-subtle">Located within the home country.</span>
                    </span>
                  </label>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${formState.is_featured ? 'border-warning/50 bg-warning-soft/40' : 'border-border hover:bg-surface-muted'}`}>
                    <input
                      type="checkbox"
                      checked={formState.is_featured}
                      onChange={(event) => handleFieldChange('is_featured', event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-border-strong text-warning focus:ring-warning"
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-content"><Star className="h-4 w-4 text-warning" />Featured</span>
                      <span className="mt-1 block text-xs leading-5 text-content-subtle">Highlight this destination in discovery.</span>
                    </span>
                  </label>
                </div>
              </section>
            </div>

            <aside className="space-y-5">
              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Cover image</h2>
                  <p className="mt-1 text-sm text-content-subtle">Choose a clear landscape image to represent this place.</p>
                </div>

                <DragDropUpload
                  label="Destination image"
                  value={formState.image_url}
                  alt={formState.image_alt || formState.name}
                  onChange={(url) => handleFieldChange('image_url', url)}
                  accept="image/*"
                  helperText="JPG, PNG or WEBP · max 10MB"
                  uploadButtonClassName="min-h-32 max-w-none flex-col justify-center gap-3 rounded-xl"
                />

                <div>
                  <label className={labelClass} htmlFor="destination-image-alt">Image alt text</label>
                  <input
                    id="destination-image-alt"
                    value={formState.image_alt}
                    onChange={(event) => handleFieldChange('image_alt', event.target.value)}
                    maxLength={500}
                    className={inputClass}
                    placeholder="Describe what the image shows"
                    aria-describedby="destination-image-alt-help"
                  />
                  <p id="destination-image-alt-help" className="mt-1.5 text-xs leading-5 text-content-subtle">
                    A short description helps people using screen readers understand the image.
                  </p>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary-soft/40 p-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p className="text-xs leading-5 text-content-muted">Destination details and image appear in public listings after saving.</p>
                </div>
              </section>
            </aside>
          </div>

          {(!isEditing || hasChanges) && (
            <div
              className="fixed bottom-5 right-5 z-40 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-5"
              style={{ left: 'calc(var(--sidebar-offset, 0px) + 20px)' }}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-content">
                  {isEditing ? 'Unsaved changes' : 'Ready to create destination'}
                </p>
                <p className="mt-0.5 text-xs text-content-subtle">
                  {isEditing
                    ? 'Save your destination changes or cancel to discard them.'
                    : 'Fields marked * are required. Create the destination when its details are complete.'}
                </p>
              </div>
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => navigate('/destinations')}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-border-strong bg-surface px-5 text-sm font-semibold text-content-muted transition hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || loadingDestination}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-success px-5 text-sm font-semibold text-inverse transition hover:bg-success-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {saving ? 'Saving...' : isEditing ? 'Save changes' : 'Create destination'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
};

export default DestinationForm;
