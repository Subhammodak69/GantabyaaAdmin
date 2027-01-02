import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Check,
  Globe2,
  LoaderCircle,
  MapPin,
  Package2,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import SelectField from '../component/common/SelectField';
import { apiCall, handleApiError } from '../utils/apiCall';

const packageTypes = ['DOMESTIC', 'INTERNATIONAL'];
const packageTypeOptions = packageTypes.map((type) => ({ value: type, label: type }));

const defaultForm = {
  tour_code: '',
  slug: '',
  title: '',
  destination_id: '',
  type: 'DOMESTIC',
  description: '',
  seo_title: '',
  seo_description: '',
  is_featured: false,
  is_active: true,
};

const formFromPackage = (tourPackage) => ({
  tour_code: tourPackage?.tour_code || '',
  slug: tourPackage?.slug || '',
  title: tourPackage?.title || '',
  destination_id: tourPackage?.destination_id || '',
  type: tourPackage?.type || 'DOMESTIC',
  description: tourPackage?.description || '',
  seo_title: tourPackage?.seo_title || '',
  seo_description: tourPackage?.seo_description || '',
  is_featured: Boolean(tourPackage?.is_featured),
  is_active: tourPackage?.is_active !== false,
});

const TourPackageForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { packageId } = useParams();
  const packageFromState = location.state?.package;
  const isEditing = Boolean(packageId);
  const [formState, setFormState] = useState(defaultForm);
  const [initialFormState, setInitialFormState] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [destLoading, setDestLoading] = useState(true);
  const [destinationError, setDestinationError] = useState('');
  const [loadingPackage, setLoadingPackage] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadDestinations = async () => {
      setDestLoading(true);
      setDestinationError('');
      try {
        const response = await apiCall('/api/v1/admin/destinations?page=1&page_size=100', 'GET');
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load destinations.');
        }
        if (!Array.isArray(payload?.data)) {
          throw new Error('The destination list returned an invalid response.');
        }
        if (isMounted) {
          setDestinations(payload.data.map((destination) => ({
            value: destination.id,
            label: destination.name,
            is_domestic: destination.is_domestic !== false,
          })));
        }
      } catch (error) {
        if (isMounted) {
          setDestinationError(error?.message || 'Unable to load destinations.');
          handleApiError(error, 'Unable to load destinations.');
        }
      } finally {
        if (isMounted) setDestLoading(false);
      }
    };

    loadDestinations();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    if (!packageId) {
      setFormState(defaultForm);
      setInitialFormState(null);
      setLoadingPackage(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    if (packageFromState?.id === packageId) {
      const packageForm = formFromPackage(packageFromState);
      setFormState(packageForm);
      setInitialFormState(packageForm);
      setLoadingPackage(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    const loadPackage = async () => {
      setLoadingPackage(true);
      setLoadError('');
      try {
        const response = await apiCall(`/api/v1/admin/tour-packages/${packageId}`, 'GET');
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload?.data) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load this tour package.');
        }
        if (isMounted) {
          const packageForm = formFromPackage(payload.data);
          setFormState(packageForm);
          setInitialFormState(packageForm);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error?.message || 'Unable to load this tour package.');
          handleApiError(error, 'Unable to load this tour package.');
        }
      } finally {
        if (isMounted) setLoadingPackage(false);
      }
    };

    loadPackage();
    return () => {
      isMounted = false;
    };
  }, [packageFromState, packageId]);

  const formDestinations = useMemo(
    () => destinations.filter((destination) => (
      destination.is_domestic === (formState.type === 'DOMESTIC')
    )),
    [destinations, formState.type]
  );
  const hasChanges = useMemo(
    () => !initialFormState || JSON.stringify(formState) !== JSON.stringify(initialFormState),
    [formState, initialFormState]
  );

  const handleFieldChange = (field, value) => {
    setFormState((current) => {
      if (field !== 'type') {
        return { ...current, [field]: value };
      }

      const currentDestination = destinations.find((destination) => destination.value === current.destination_id);
      const destinationMatchesType = currentDestination
        && currentDestination.is_domestic === (value === 'DOMESTIC');

      return {
        ...current,
        type: value,
        destination_id: destinationMatchesType ? current.destination_id : '',
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tour_code: formState.tour_code.trim(),
        slug: formState.slug.trim(),
        title: formState.title.trim(),
        destination_id: formState.destination_id || '',
        type: formState.type,
        description: formState.description,
        seo_title: formState.seo_title.trim() || null,
        seo_description: formState.seo_description.trim() || null,
        is_featured: Boolean(formState.is_featured),
        is_active: Boolean(formState.is_active),
      };
      const response = await apiCall(
        isEditing ? `/api/v1/admin/tour-packages/${packageId}` : '/api/v1/admin/tour-packages',
        isEditing ? 'PATCH' : 'POST',
        payload
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save tour package.');
      }
      toast.success(result?.message || (isEditing ? 'Tour package updated successfully' : 'Tour package created successfully'));
      navigate('/tour-packages');
    } catch (error) {
      handleApiError(error, isEditing ? 'Unable to update package' : 'Unable to create package');
    } finally {
      setSaving(false);
    }
  };

  const selectedDestination = destinations.find((destination) => destination.value === formState.destination_id);
  const inputClass =
    'w-full rounded-xl border border-border bg-surface px-3.5 py-3 text-sm text-content placeholder:text-content-subtle shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
  const labelClass = 'mb-1.5 block text-sm font-semibold text-content';
  const fallbackTitle = formState.title.trim() || 'Package title preview';
  const fallbackDescription = formState.seo_description.trim()
    || formState.description.trim()
    || 'A package description will be generated from the tour details when no SEO description is provided.';

  return (
    <div className={`mx-auto w-full space-y-6 ${isEditing && hasChanges ? 'pb-56' : 'pb-10'}`}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate('/tour-packages')}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-content-muted transition hover:bg-surface-muted"
          aria-label="Back to tour packages"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Tour catalog</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-content sm:text-3xl">
            {isEditing ? 'Edit tour package' : 'Add a tour package'}
          </h1>
          <p className="mt-1 text-sm text-content-subtle">
            {isEditing
              ? 'Update the master package, destination, and search appearance.'
              : 'Create a master package before adding its seasonal variants and departures.'}
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary bg-primary-soft px-3 py-2 text-xs font-semibold text-primary">
          <Package2 className="h-4 w-4" />
          Master package
        </span>
      </header>

      {loadingPackage ? (
        <div className="flex min-h-56 items-center justify-center rounded-2xl border border-border bg-surface">
          <div className="flex items-center gap-3 text-sm font-medium text-content-muted">
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
            Loading tour package...
          </div>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-5">
          <p className="font-semibold text-danger">Tour package could not be loaded</p>
          <p className="mt-1 text-sm text-content-muted">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate('/tour-packages')}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-surface px-4 text-sm font-semibold text-content transition hover:bg-surface-muted"
          >
            Back to tour packages
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-5">
              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Package identity</h2>
                  <p className="mt-1 text-sm text-content-subtle">Set the internal code, public title, and URL slug.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="tour-package-code">
                      Tour code <span className="text-danger">*</span>
                    </label>
                    <input
                      id="tour-package-code"
                      value={formState.tour_code}
                      onChange={(event) => handleFieldChange('tour_code', event.target.value)}
                      className={inputClass}
                      placeholder="e.g. COB-HT-101"
                      maxLength={20}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="tour-package-slug">
                      URL slug <span className="text-danger">*</span>
                    </label>
                    <input
                      id="tour-package-slug"
                      value={formState.slug}
                      onChange={(event) => handleFieldChange('slug', event.target.value)}
                      className={inputClass}
                      placeholder="darjeeling-hill-escape"
                      maxLength={200}
                      required
                    />
                    <p className="mt-1.5 text-xs leading-5 text-content-subtle">Used to create the public package URL.</p>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="tour-package-title">
                      Package title <span className="text-danger">*</span>
                    </label>
                    <input
                      id="tour-package-title"
                      value={formState.title}
                      onChange={(event) => handleFieldChange('title', event.target.value)}
                      className={inputClass}
                      placeholder="e.g. Darjeeling Hill Escape"
                      maxLength={200}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Package type</label>
                    <SelectField
                      inputId="tour-package-type"
                      options={packageTypeOptions}
                      value={packageTypeOptions.find((option) => option.value === formState.type) || null}
                      onChange={(option) => handleFieldChange('type', option?.value || 'DOMESTIC')}
                      isSearchable={false}
                      placeholder="Select type"
                      menuPlacement="auto"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Destination</label>
                    <SelectField
                      inputId="tour-package-destination"
                      options={formDestinations}
                      value={formDestinations.find((destination) => destination.value === formState.destination_id) || null}
                      onChange={(option) => handleFieldChange('destination_id', option?.value || '')}
                      isSearchable
                      isLoading={destLoading}
                      placeholder={destLoading ? 'Loading destinations...' : 'Select destination'}
                      noOptionsMessage={() => `No ${formState.type === 'DOMESTIC' ? 'domestic' : 'international'} destinations available`}
                      menuPlacement="auto"
                    />
                    {destinationError ? (
                      <p className="mt-1.5 text-xs text-danger">{destinationError}</p>
                    ) : (
                      <p className="mt-1.5 text-xs leading-5 text-content-subtle">
                        Only destinations matching the selected package type are shown.
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="tour-package-description">Package description</label>
                    <textarea
                      id="tour-package-description"
                      value={formState.description}
                      onChange={(event) => handleFieldChange('description', event.target.value)}
                      rows={5}
                      className={`${inputClass} resize-y`}
                      placeholder="Describe the package and the experience it offers."
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
                    <SearchCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-content">Search engine metadata</h2>
                    <p className="mt-1 text-sm text-content-subtle">
                      Leave either field blank to use a suitable value generated from the package content.
                    </p>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className={labelClass} htmlFor="tour-package-seo-title">SEO title</label>
                    <input
                      id="tour-package-seo-title"
                      value={formState.seo_title}
                      onChange={(event) => handleFieldChange('seo_title', event.target.value)}
                      maxLength={200}
                      className={inputClass}
                      placeholder="Generated from package title when blank"
                    />
                    <p className="mt-1.5 text-right text-xs text-content-subtle">{formState.seo_title.length}/200</p>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="tour-package-seo-description">Meta description</label>
                    <textarea
                      id="tour-package-seo-description"
                      value={formState.seo_description}
                      onChange={(event) => handleFieldChange('seo_description', event.target.value)}
                      rows={4}
                      maxLength={500}
                      className={`${inputClass} resize-y`}
                      placeholder="Generated from package content when blank"
                    />
                    <p className="mt-1.5 text-right text-xs text-content-subtle">{formState.seo_description.length}/500</p>
                  </div>
                </div>
              </section>

              {(!isEditing || hasChanges) && (
                <div
                  className="fixed bottom-5 right-5 z-40 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  style={{ left: 'calc(var(--sidebar-offset, 0px) + 20px)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-content">
                      {isEditing ? 'Unsaved changes' : 'Ready to create package'}
                    </p>
                    <p className="mt-0.5 text-xs text-content-subtle">
                      {isEditing
                        ? 'Save your package changes or cancel to discard them.'
                        : 'Create the package when all required details are complete.'}
                    </p>
                  </div>
                  <div className="flex flex-col-reverse gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => navigate('/tour-packages')}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-content-muted transition hover:bg-surface-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-inverse shadow-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {saving ? 'Saving...' : isEditing ? 'Save changes' : 'Create package'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <aside className="space-y-4 xl:sticky xl:top-5">
              <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Package2 className="h-5 w-5" />
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-content-subtle">Package preview</p>
                <p className="mt-1 break-words text-lg font-bold text-content">{fallbackTitle}</p>
                <p className="mt-2 text-sm leading-6 text-content-muted">{fallbackDescription}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                    <Globe2 className="h-3.5 w-3.5" />
                    {formState.type}
                  </span>
                  {selectedDestination && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-content-muted">
                      <MapPin className="h-3.5 w-3.5" />
                      {selectedDestination.label}
                    </span>
                  )}
                </div>
              </section>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition hover:border-warning">
                <input
                  type="checkbox"
                  checked={formState.is_featured}
                  onChange={(event) => handleFieldChange('is_featured', event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-content">
                    <Star className="h-4 w-4 text-warning" />
                    Featured package
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-content-subtle">
                    Highlight this package in featured sections where supported.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition hover:border-success">
                <input
                  type="checkbox"
                  checked={formState.is_active}
                  onChange={(event) => handleFieldChange('is_active', event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-content">
                    <ShieldCheck className="h-4 w-4 text-success" />
                    Active package
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-content-subtle">
                    Active packages can be selected and shown in customer-facing flows.
                  </span>
                </span>
              </label>

              <div className="rounded-2xl border border-info bg-info-soft p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-content">
                  <Sparkles className="h-4 w-4 text-info" />
                  SEO preview
                </div>
                <p className="mt-3 text-xs font-semibold text-content">{formState.seo_title.trim() || fallbackTitle}</p>
                <p className="mt-1 line-clamp-3 text-xs leading-5 text-content-muted">{fallbackDescription}</p>
              </div>
            </aside>
          </div>
        </form>
      )}
    </div>
  );
};

export default TourPackageForm;
