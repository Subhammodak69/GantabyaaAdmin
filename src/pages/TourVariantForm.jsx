import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  LoaderCircle,
  Package2,
  Plus,
  Route,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import CustomDatePicker from '../component/common/CustomDatePicker';
import SelectField from '../component/common/SelectField';
import { apiCall, handleApiError } from '../utils/apiCall';
import { sanitizeNumericInput } from '../utils/inputValidation';
import { getPackageVariantsPath } from '../utils/tourNavigation';

const occupancyTypeOptions = [
  'Double/Twin/Triple sharing',
  'Single supplement',
  'Child with bed',
  'Child without bed',
];

const createDefaultOccupancyPricing = () => occupancyTypeOptions.map((occupancy_type) => ({
  persons: 1,
  occupancy_type,
  list_price: 0,
  selling_price: 0,
  list_price_usd: 0,
  selling_price_usd: 0,
}));

const defaultForm = {
  tour_id: '',
  slug: '',
  name: '',
  season_name: '',
  valid_from: '',
  valid_to: '',
  duration_days: 0,
  duration_nights: 0,
  list_price: 0,
  selling_price: 0,
  pricing_basis: 'Per person',
  occupancy_type: 'Twin sharing',
  person_pricing: createDefaultOccupancyPricing(),
  badge: '',
  is_default: false,
  is_active: true,
};


const formFromVariant = (variant) => {
  const baseListPrice = Number(variant?.list_price ?? variant?.price) || 0;
  const baseSellingPrice = Number(variant?.selling_price ?? variant?.price) || 0;
  const baseOccupancy = String(variant?.occupancy_type || 'Twin sharing').trim() || 'Twin sharing';
  const savedPersonPricing = (Array.isArray(variant?.person_pricing) ? variant.person_pricing : [])
    .filter((row) => Number(row?.persons) >= 1)
    .map((row) => ({
      persons: Number(row.persons),
      occupancy_type: String(row.occupancy_type || baseOccupancy).trim() || baseOccupancy,
      list_price: Number(row.list_price) || 0,
      selling_price: Number(row.selling_price) || 0,
      list_price_usd: Number(row.list_price_usd) || 0,
      selling_price_usd: Number(row.selling_price_usd) || 0,
    }));
  const onePersonRow = savedPersonPricing.find((row) => row.persons === 1);
  const personPricing = onePersonRow
    ? savedPersonPricing
    : savedPersonPricing.length
      ? savedPersonPricing
      : createDefaultOccupancyPricing().map((row, index) => ({
          ...row,
          list_price: index === 0 ? baseListPrice : 0,
          selling_price: index === 0 ? baseSellingPrice : 0,
        }));

  return {
    tour_id: variant?.tour_id || '',
    slug: variant?.slug || '',
    name: variant?.name || '',
    season_name: variant?.season_name || '',
    valid_from: variant?.valid_from ? variant.valid_from.substring(0, 10) : '',
    valid_to: variant?.valid_to ? variant.valid_to.substring(0, 10) : '',
    duration_days: variant?.duration_days || 0,
    duration_nights: variant?.duration_nights || 0,
    list_price: baseListPrice,
    selling_price: baseSellingPrice,
    pricing_basis: variant?.pricing_basis || 'Per person',
    occupancy_type: baseOccupancy,
    person_pricing: personPricing,
    badge: variant?.badge || '',
    is_default: Boolean(variant?.is_default),
    is_active: variant?.is_active !== false,
  };
};

const TourVariantForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { packageId, variantId } = useParams();
  const packageInfo = location.state?.package || null;
  const variantFromState = location.state?.variant;
  const isEditing = Boolean(variantId);
  const [formState, setFormState] = useState({
    ...defaultForm,
    tour_id: packageId || packageInfo?.id || '',
  });
  const [initialFormState, setInitialFormState] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loadingVariant, setLoadingVariant] = useState(isEditing);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    let isMounted = true;

    if (!variantId) {
      setFormState({ ...defaultForm, tour_id: packageId || packageInfo?.id || '' });
      setInitialFormState(null);
      setLoadingVariant(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    if (variantFromState?.id === variantId) {
      const variantForm = formFromVariant(variantFromState);
      setFormState(variantForm);
      setInitialFormState(variantForm);
      setLoadingVariant(false);
      setLoadError('');
      return () => {
        isMounted = false;
      };
    }

    const loadVariant = async () => {
      setLoadingVariant(true);
      setLoadError('');
      try {
        const query = new URLSearchParams({ page: '1', page_size: '100' });
        let response = await apiCall(
          `/api/v1/admin/tour-packages/${encodeURIComponent(packageId)}/variants?${query}`,
          'GET'
        );
        if (!response.ok) {
          response = await apiCall(
            `/api/v1/admin/tour-variants?tour_id=${encodeURIComponent(packageId)}&${query}`,
            'GET'
          );
        }
        const payload = await response.json().catch(() => ({}));
        const variant = Array.isArray(payload?.data)
          ? payload.data.find((item) => item.id === variantId)
          : null;
        if (!response.ok || !variant) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load this tour variant.');
        }
        if (isMounted) {
          const variantForm = formFromVariant(variant);
          setFormState(variantForm);
          setInitialFormState(variantForm);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error?.message || 'Unable to load this tour variant.');
          handleApiError(error, 'Unable to load this tour variant.');
        }
      } finally {
        if (isMounted) setLoadingVariant(false);
      }
    };

    loadVariant();
    return () => {
      isMounted = false;
    };
  }, [packageId, packageInfo?.id, variantFromState, variantId]);

  useEffect(() => {
    if (packageId || isEditing) return undefined;
    let isMounted = true;
    const loadPackages = async () => {
      setLoadingPackages(true);
      try {
        const response = await apiCall('/api/v1/admin/tour-packages?page=1&page_size=100', 'GET');
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load tour packages.');
        }
        if (isMounted) setPackages(Array.isArray(payload?.data) ? payload.data : []);
      } catch (error) {
        if (isMounted) handleApiError(error, 'Unable to load tour packages.');
      } finally {
        if (isMounted) setLoadingPackages(false);
      }
    };
    loadPackages();
    return () => {
      isMounted = false;
    };
  }, [isEditing, packageId]);

  const selectedPackage = useMemo(
    () => packageInfo || packages.find((item) => item.id === formState.tour_id) || null,
    [formState.tour_id, packageInfo, packages]
  );
  const hasChanges = useMemo(
    () => !initialFormState || JSON.stringify(formState) !== JSON.stringify(initialFormState),
    [formState, initialFormState]
  );

  const handleFieldChange = (field, value) => {
    setFormState((current) => ({ ...current, [field]: value }));
  };

  const handlePersonPricingChange = (index, field, value) => {
    setFormState((current) => ({
      ...current,
      person_pricing: current.person_pricing.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row
      ),
    }));
  };

  const addPersonPricingRow = () => {
    setFormState((current) => {
      return {
        ...current,
        person_pricing: [
          ...current.person_pricing,
        { persons: 1, occupancy_type: 'Double/Twin/Triple sharing', list_price: 0, selling_price: 0, list_price_usd: 0, selling_price_usd: 0 },
        ],
      };
    });
  };

  const removePersonPricingRow = (index) => {
    setFormState((current) => ({
      ...current,
      person_pricing: current.person_pricing.filter((_, rowIndex) => rowIndex !== index),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formState.tour_id && !packageId && !packageInfo?.id) {
      toast.error('Select a tour package');
      return;
    }
    setSaving(true);
    try {
      const normalizedPersonPricing = formState.person_pricing
        .map((row) => ({
          persons: Number(row.persons) || 0,
          occupancy_type: String(row.occupancy_type || 'Twin sharing').trim() || 'Twin sharing',
          list_price: Number(row.list_price) || 0,
          selling_price: Number(row.selling_price) || 0,
          list_price_usd: Number(row.list_price_usd) || 0,
          selling_price_usd: Number(row.selling_price_usd) || 0,
        }))
        .filter((row) => row.persons >= 1)
        .sort((left, right) => left.persons - right.persons);
      const fallbackSellingPrice = normalizedPersonPricing.length
        ? normalizedPersonPricing.reduce((lowest, row) => Math.min(lowest, row.selling_price), normalizedPersonPricing[0].selling_price)
        : 0;
      const fallbackListPrice = normalizedPersonPricing.length
        ? normalizedPersonPricing.reduce((lowest, row) => Math.min(lowest, row.list_price), normalizedPersonPricing[0].list_price)
        : 0;
      const commonFields = {
        slug: formState.slug.trim(),
        name: formState.name.trim(),
        season_name: formState.season_name.trim(),
        valid_from: formState.valid_from || '',
        valid_to: formState.valid_to || '',
        duration_days: Number(formState.duration_days) || 0,
        duration_nights: Number(formState.duration_nights) || 0,
        list_price: fallbackListPrice,
        selling_price: fallbackSellingPrice,
        pricing_basis: 'Per person',
        occupancy_type: 'Twin sharing',
        person_pricing: normalizedPersonPricing,
        badge: formState.badge.trim(),
        is_default: Boolean(formState.is_default),
        is_active: Boolean(formState.is_active),
      };
      const payload = isEditing
        ? commonFields
        : { ...commonFields, tour_id: formState.tour_id || packageId || packageInfo?.id || '' };
      const response = await apiCall(
        isEditing ? `/api/v1/admin/tour-variants/${variantId}` : '/api/v1/admin/tour-variants',
        isEditing ? 'PATCH' : 'POST',
        payload
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save tour variant');
      }
      toast.success(result?.message || (isEditing ? 'Variant updated' : 'Variant created'));
      navigate(getPackageVariantsPath(formState.tour_id || packageId || packageInfo?.id), {
        state: selectedPackage ? { package: selectedPackage } : undefined,
      });
    } catch (error) {
      handleApiError(error, isEditing ? 'Unable to update variant' : 'Unable to create variant');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-border bg-surface px-3.5 py-3 text-sm text-content placeholder:text-content-subtle shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
  const labelClass = 'mb-1.5 block text-sm font-semibold text-content';
  const hintClass = 'mt-1.5 text-xs leading-5 text-content-subtle';

  return (
    <div className={`mx-auto w-full space-y-6 ${isEditing && hasChanges ? 'pb-56' : 'pb-10'}`}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate(packageId ? getPackageVariantsPath(packageId) : '/tour-variants', {
            state: packageInfo ? { package: packageInfo } : undefined,
          })}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-content-muted transition hover:bg-surface-muted"
          aria-label="Back to tour variants"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {selectedPackage?.title || selectedPackage?.tour_code || 'Tour package'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-content sm:text-3xl">
            {isEditing ? 'Edit tour variant' : 'Add tour variant'}
          </h1>
          <p className="mt-1 text-sm text-content-subtle">
            Configure seasonal dates, package duration, pricing, and availability.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary bg-primary-soft px-3 py-2 text-xs font-semibold text-primary">
          <Route className="h-4 w-4" />
          Seasonal variant
        </span>
      </header>

      {loadingVariant ? (
        <div className="flex min-h-56 items-center justify-center rounded-2xl border border-border bg-surface">
          <div className="flex items-center gap-3 text-sm font-medium text-content-muted">
            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
            Loading tour variant...
          </div>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-5">
          <p className="font-semibold text-danger">Tour variant could not be loaded</p>
          <p className="mt-1 text-sm text-content-muted">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate(packageId ? getPackageVariantsPath(packageId) : '/tour-variants')}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-surface px-4 text-sm font-semibold text-content transition hover:bg-surface-muted"
          >
            Back to variants
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="space-y-5">
              {!packageId && !isEditing && (
                <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                  <div>
                    <h2 className="text-base font-semibold text-content">Choose a package</h2>
                    <p className="mt-1 text-sm text-content-subtle">Every variant belongs to a master tour package.</p>
                  </div>
                  <SelectField
                    inputId="variant-tour-package"
                    aria-label="Tour package"
                    options={packages.map((item) => ({
                      value: item.id,
                      label: `${item.title || item.name || 'Untitled package'}${item.tour_code ? ` · ${item.tour_code}` : ''}`,
                    }))}
                    value={packages
                      .map((item) => ({
                        value: item.id,
                        label: `${item.title || item.name || 'Untitled package'}${item.tour_code ? ` · ${item.tour_code}` : ''}`,
                      }))
                      .find((option) => option.value === formState.tour_id) || null}
                    onChange={(option) => handleFieldChange('tour_id', option?.value || '')}
                    isLoading={loadingPackages}
                    isSearchable
                    placeholder={loadingPackages ? 'Loading packages...' : 'Select a tour package'}
                    menuPlacement="auto"
                  />
                </section>
              )}

              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Variant identity</h2>
                  <p className="mt-1 text-sm text-content-subtle">Use a clear name and URL slug for this package season.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="variant-name">Variant name <span className="text-danger">*</span></label>
                    <input
                      id="variant-name"
                      value={formState.name}
                      onChange={(event) => handleFieldChange('name', event.target.value)}
                      className={inputClass}
                      placeholder="e.g. Kashmir Summer Escape"
                      maxLength={150}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="variant-slug">URL slug <span className="text-danger">*</span></label>
                    <input
                      id="variant-slug"
                      value={formState.slug}
                      onChange={(event) => handleFieldChange('slug', event.target.value)}
                      className={inputClass}
                      placeholder="kashmir-summer-escape"
                      maxLength={180}
                      required
                    />
                    <p className={hintClass}>Used to identify the variant in its public URL.</p>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="variant-season">Season name</label>
                    <input
                      id="variant-season"
                      value={formState.season_name}
                      onChange={(event) => handleFieldChange('season_name', event.target.value)}
                      className={inputClass}
                      placeholder="Summer, monsoon, winter..."
                      maxLength={100}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="variant-badge">Badge</label>
                    <input
                      id="variant-badge"
                      value={formState.badge}
                      onChange={(event) => handleFieldChange('badge', event.target.value)}
                      className={inputClass}
                      placeholder="e.g. Best seller"
                      maxLength={50}
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Travel dates and duration</h2>
                  <p className="mt-1 text-sm text-content-subtle">Set the period when this seasonal variant is offered.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Valid from</label>
                    <CustomDatePicker
                      value={formState.valid_from}
                      includeTime={false}
                      onChange={(value) => handleFieldChange('valid_from', value)}
                      placeholder="Choose start date"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Valid to</label>
                    <CustomDatePicker
                      value={formState.valid_to}
                      includeTime={false}
                      onChange={(value) => handleFieldChange('valid_to', value)}
                      placeholder="Choose end date"
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="variant-duration-days">Duration in days</label>
                    <input
                      id="variant-duration-days"
                      type="text"
                      inputMode="numeric"
                      value={formState.duration_days}
                      onChange={(event) => handleFieldChange('duration_days', sanitizeNumericInput(event.target.value))}
                      className={inputClass}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="variant-duration-nights">Duration in nights</label>
                    <input
                      id="variant-duration-nights"
                      type="text"
                      inputMode="numeric"
                      value={formState.duration_nights}
                      onChange={(event) => handleFieldChange('duration_nights', sanitizeNumericInput(event.target.value))}
                      className={inputClass}
                      placeholder="0"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-content">Occupancy pricing</h2>
                  <p className="mt-1 text-sm text-content-subtle">Set the INR base portion and USD foreign-trip portion for each occupancy category.</p>
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-content-subtle">Example: INR 120000 + $1200</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={addPersonPricingRow}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-primary/30 bg-primary-soft px-3 text-xs font-semibold text-primary transition hover:bg-primary/10"
                      >
                        <Plus className="h-4 w-4" />
                        Add person price
                      </button>
                    </div>
                  </div>

                  {formState.person_pricing.length > 0 ? (
                    <div className="mt-4 space-y-3">
                      {formState.person_pricing.map((row, index) => (
                        <div key={index} className="grid items-end gap-3 rounded-xl border border-border bg-surface-muted/40 p-3 xl:grid-cols-[minmax(12rem,1.35fr)_minmax(8rem,1fr)_minmax(7rem,0.8fr)_minmax(8rem,1fr)_minmax(7rem,0.8fr)_2.5rem]">
                          <div>
                            <label className={labelClass} htmlFor={`person-occupancy-${index}`}>Occupancy type</label>
                            <SelectField
                              inputId={`person-occupancy-${index}`}
                              aria-label="Occupancy type"
                              isSearchable={false}
                              menuPlacement="bottom"
                              options={occupancyTypeOptions.map((option) => ({
                                value: option,
                                label: option,
                              }))}
                              value={occupancyTypeOptions
                                .map((option) => ({ value: option, label: option }))
                                .find((option) => option.value === row.occupancy_type)
                                || { value: 'Double/Twin/Triple sharing', label: 'Double/Twin/Triple sharing' }}
                              onChange={(option) => handlePersonPricingChange(
                                index,
                                'occupancy_type',
                                option?.value || 'Double/Twin/Triple sharing'
                              )}
                            />
                          </div>
                          <div>
                            <label className={labelClass} htmlFor={`person-list-price-${index}`}>List price (₹)</label>
                            <input
                              id={`person-list-price-${index}`}
                              type="text"
                              inputMode="decimal"
                              value={row.list_price}
                              onChange={(event) => handlePersonPricingChange(index, 'list_price', sanitizeNumericInput(event.target.value))}
                              className={inputClass}
                              placeholder="15000"
                            />
                          </div>
                          <div>
                            <label className={labelClass} htmlFor={`person-list-price-usd-${index}`}>List (USD)</label>
                            <input
                              id={`person-list-price-usd-${index}`}
                              type="text"
                              inputMode="decimal"
                              value={row.list_price_usd}
                              onChange={(event) => handlePersonPricingChange(index, 'list_price_usd', sanitizeNumericInput(event.target.value))}
                              className={inputClass}
                              placeholder="1200"
                            />
                          </div>
                          <div>
                            <label className={labelClass} htmlFor={`person-selling-price-${index}`}>Selling price (₹)</label>
                            <input
                              id={`person-selling-price-${index}`}
                              type="text"
                              inputMode="decimal"
                              value={row.selling_price}
                              onChange={(event) => handlePersonPricingChange(index, 'selling_price', sanitizeNumericInput(event.target.value))}
                              className={inputClass}
                              placeholder="12999"
                            />
                          </div>
                          <div>
                            <label className={labelClass} htmlFor={`person-selling-price-usd-${index}`}>Selling (USD)</label>
                            <input
                              id={`person-selling-price-usd-${index}`}
                              type="text"
                              inputMode="decimal"
                              value={row.selling_price_usd}
                              onChange={(event) => handlePersonPricingChange(index, 'selling_price_usd', sanitizeNumericInput(event.target.value))}
                              className={inputClass}
                              placeholder="1100"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removePersonPricingRow(index)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl border border-danger/20 text-danger transition hover:bg-danger-soft"
                            aria-label={`Remove price for ${row.persons || 'this'} people`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-xs text-content-subtle">
                      No person-specific prices. The standard selling price will remain in use.
                    </p>
                  )}
                </div>
              </section>

              {(!isEditing || hasChanges) && (
                <div
                  className="fixed bottom-5 right-5 z-40 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  style={{ left: 'calc(var(--sidebar-offset, 0px) + 20px)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-content">
                      {isEditing ? 'Unsaved changes' : 'Ready to create variant'}
                    </p>
                    <p className="mt-0.5 text-xs text-content-subtle">
                      {isEditing
                        ? 'Save your variant changes or cancel to discard them.'
                        : 'Create the variant when its package and required details are set.'}
                    </p>
                  </div>
                  <div className="flex flex-col-reverse gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => navigate(packageId ? getPackageVariantsPath(packageId) : '/tour-variants', {
                        state: packageInfo ? { package: packageInfo } : undefined,
                      })}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-content-muted transition hover:bg-surface-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || loadingPackages}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-inverse shadow-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {saving ? 'Saving...' : isEditing ? 'Save changes' : 'Create variant'}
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
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-content-subtle">Linked package</p>
                <p className="mt-1 break-words text-lg font-bold text-content">
                  {selectedPackage?.title || selectedPackage?.name || (packageId ? 'Linked tour package' : 'Select a tour package')}
                </p>
                <p className="mt-1 text-sm text-content-subtle">
                  {selectedPackage?.destination || selectedPackage?.tour_code || packageId || 'Variants are managed under a master package.'}
                </p>
              </section>

              <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-content-subtle">Occupancy prices</p>
                    <p className="mt-1 text-2xl font-bold text-content">
                      {formState.person_pricing.length} {formState.person_pricing.length === 1 ? 'category' : 'categories'}
                    </p>
                    <p className="mt-1 text-xs text-content-subtle">Public prices shown by travelers</p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-soft text-success">
                    <Wallet className="h-5 w-5" />
                  </div>
                </div>
              </section>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm transition hover:border-primary">
                <input
                  type="checkbox"
                  checked={formState.is_default}
                  onChange={(event) => handleFieldChange('is_default', event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-content">
                    <BadgeCheck className="h-4 w-4 text-primary" />
                    Default variant
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-content-subtle">
                    Mark this as the primary option shown for the package.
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
                    <Check className="h-4 w-4 text-success" />
                    Active variant
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-content-subtle">
                    Inactive variants stay in the admin catalog but are not available for booking.
                  </span>
                </span>
              </label>

              <div className="rounded-2xl border border-info bg-info-soft p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-content">
                  <CalendarDays className="h-4 w-4 text-info" />
                  Seasonal availability
                </div>
                <p className="mt-1.5 text-xs leading-5 text-content-muted">
                  Dates and occupancy details help customers choose the right departure season.
                </p>
                {formState.badge && (
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-content">
                    <Tag className="h-3.5 w-3.5 text-warning" />
                    {formState.badge}
                  </span>
                )}
              </div>
            </aside>
          </div>
        </form>
      )}
    </div>
  );
};

export default TourVariantForm;
