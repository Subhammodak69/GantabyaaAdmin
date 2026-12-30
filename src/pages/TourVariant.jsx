import React, { useCallback, useEffect, useState } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus,
  Route,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  CalendarDays,
  ArrowLeft,
  Eye,
  Star,
  X,
} from 'lucide-react';
import Modal from '../component/common/Modal';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import CustomDatePicker from '../component/common/CustomDatePicker';
import Pagination from '../component/common/PaginationComponent';
import ActionMenu from '../component/common/ActionMenu';
import { apiCall, handleApiError } from '../utils/apiCall';
import { getVariantDetailsPath } from '../utils/tourNavigation';
import { sanitizeNumericInput } from '../utils/inputValidation';
import useDebouncedValue from '../hooks/useDebouncedValue';

/* ─── Variant form defaults ─── */
const defaultVariantForm = {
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
  badge: '',
  is_default: false,
  is_active: true,
};

/* ═══════════════════════════════════════════════
   MAIN — TourVariant  (Variants | Reviews hub)
   Reviews lives on its own route:
   /tour-packages/:packageId/reviews  (TourReviews.jsx)
═══════════════════════════════════════════════ */
const TourVariant = () => {
  const navigate = useNavigate();
  const { packageId } = useParams();
  const location = useLocation();
  const packageInfo = location.state?.package || null;

  /* ── Variant state ── */
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [isDeleteVariantModalOpen, setIsDeleteVariantModalOpen] = useState(false);
  const [deleteVariantTarget, setDeleteVariantTarget] = useState(null);
  const [deletingVariant, setDeletingVariant] = useState(false);
  const [formState, setFormState] = useState(defaultVariantForm);

  const loadVariants = useCallback(async (page = currentPage, limit = itemsPerPage, search = debouncedSearch) => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({ page, page_size: limit });
      if (search.trim()) queryParams.set('search', search.trim());
      let endpoint = `/api/v1/admin/tour-variants?${queryParams.toString()}`;
      if (packageId) {
        endpoint = `/api/v1/admin/tour-packages/${encodeURIComponent(packageId)}/variants?${queryParams.toString()}`;
      }
      let response = await apiCall(endpoint, 'GET');
      if (!response.ok && packageId) {
        const fallback = await apiCall(
          `/api/v1/admin/tour-variants?tour_id=${encodeURIComponent(packageId)}&${queryParams.toString()}`,
          'GET'
        );
        if (fallback.ok) response = fallback;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to fetch tour variants');
      const data = Array.isArray(payload?.data) ? payload.data : [];
      setVariants(data);
      setTotalItems(payload?.pagination?.total_items ?? data.length);
    } catch (error) {
      handleApiError(error, 'Unable to fetch tour variants');
    } finally {
      setLoading(false);
    }
  }, [packageId, currentPage, itemsPerPage, debouncedSearch]);

  useEffect(() => {
    if (debouncedSearch !== searchTerm) return;
    loadVariants(currentPage, itemsPerPage);
  }, [loadVariants, currentPage, itemsPerPage, debouncedSearch, searchTerm]);

  const resetForm = () => {
    setFormState({ ...defaultVariantForm, tour_id: packageId || packageInfo?.id || '' });
    setEditingVariant(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (variant) => {
    setEditingVariant(variant);
    setFormState({
      tour_id: variant?.tour_id || packageId || packageInfo?.id || '',
      slug: variant?.slug || '',
      name: variant?.name || '',
      season_name: variant?.season_name || '',
      valid_from: variant?.valid_from ? variant.valid_from.substring(0, 10) : '',
      valid_to: variant?.valid_to ? variant.valid_to.substring(0, 10) : '',
      duration_days: variant?.duration_days || 0,
      duration_nights: variant?.duration_nights || 0,
      list_price: variant?.list_price ?? variant?.price ?? 0,
      selling_price: variant?.selling_price ?? variant?.price ?? 0,
      pricing_basis: variant?.pricing_basis || 'Per person',
      occupancy_type: variant?.occupancy_type || 'Twin sharing',
      badge: variant?.badge || '',
      is_default: Boolean(variant?.is_default),
      is_active: variant?.is_active !== false,
    });
    setIsModalOpen(true);
  };

  const handleFieldChange = (field, value) => setFormState((p) => ({ ...p, [field]: value }));

  const goToDetails = (variant) => {
    if (!variant?.id) return;
    navigate(getVariantDetailsPath(packageId || packageInfo?.id || variant.tour_id, variant.id), {
      state: { package: packageInfo, variant },
    });
  };

  /* Reviews is a real route now, so the URL changes and survives a refresh */
  const goToReviews = () => {
    if (!packageId) return;
    navigate(`/tour-packages/${packageId}/reviews`, { state: { package: packageInfo } });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const commonFields = {
        slug: formState.slug,
        name: formState.name,
        season_name: formState.season_name,
        valid_from: formState.valid_from || '',
        valid_to: formState.valid_to || '',
        duration_days: Number(formState.duration_days) || 0,
        duration_nights: Number(formState.duration_nights) || 0,
        list_price: Number(formState.list_price) || 0,
        selling_price: Number(formState.selling_price) || 0,
        pricing_basis: formState.pricing_basis.trim() || 'Per person',
        occupancy_type: formState.occupancy_type.trim() || 'Twin sharing',
        badge: formState.badge || '',
        is_default: Boolean(formState.is_default),
        is_active: Boolean(formState.is_active),
      };
      const payload = editingVariant
        ? commonFields
        : { ...commonFields, tour_id: formState.tour_id || packageId || packageInfo?.id || '' };
      const endpoint = editingVariant
        ? `/api/v1/admin/tour-variants/${editingVariant.id}`
        : '/api/v1/admin/tour-variants';
      const response = await apiCall(endpoint, editingVariant ? 'PATCH' : 'POST', payload);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to save tour variant');
      toast.success(result?.message || (editingVariant ? 'Variant updated' : 'Variant created'));
      setIsModalOpen(false);
      resetForm();
      await loadVariants(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, editingVariant ? 'Unable to update variant' : 'Unable to create variant');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (variant) => {
    setDeleteVariantTarget(variant);
    setIsDeleteVariantModalOpen(true);
  };

  const confirmDeleteVariant = async () => {
    if (!deleteVariantTarget) return;
    setDeletingVariant(true);
    try {
      const response = await apiCall(`/api/v1/admin/tour-variants/${deleteVariantTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to delete variant');
      toast.success(result?.message || 'Variant deleted');
      setIsDeleteVariantModalOpen(false);
      setDeleteVariantTarget(null);
      await loadVariants(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, 'Unable to delete variant');
    } finally {
      setDeletingVariant(false);
    }
  };

  const filteredVariants = variants;

  return (
    <div className="space-y-4 pb-6">
      <ConfirmDeleteModal
        isOpen={isDeleteVariantModalOpen}
        onClose={() => {
          if (!deletingVariant) {
            setIsDeleteVariantModalOpen(false);
            setDeleteVariantTarget(null);
          }
        }}
        onConfirm={confirmDeleteVariant}
        title="Delete variant"
        itemLabel={deleteVariantTarget?.name || 'this variant'}
        message="This will permanently remove the selected tour variant from the package."
        confirming={deletingVariant}
      />

      {/* ── Page header ── */}
      <div className="px-2">
        <button
          type="button"
          onClick={() => navigate('/tour-packages')}
          className="mb-3 inline-flex items-center gap-2 text-sm font-medium transition hover:text-content-muted text-content-muted"
        >
          <ArrowLeft className="h-4 w-4" /> Back to packages
        </button>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-content">
          {packageInfo ? packageInfo.title : 'Tour Package'}
        </h1>
        {packageInfo && (
          <p className="mt-0.5 text-sm text-content-subtle">
            {packageInfo.destination || packageInfo.tour_code || packageId}
          </p>
        )}
      </div>

      {/* ── Navigation hub tabs & Actions ── */}
      <div className="flex flex-col gap-3 px-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-fit gap-1 rounded-2xl border border-border bg-surface-muted p-1">
          <button
            type="button"
            aria-label="Variants"
            title="Variants"
            className="flex items-center gap-2 rounded-xl bg-surface px-5 py-3 text-sm font-semibold text-content shadow-sm"
          >
            <Route className="h-4 w-4" />
            <span className="hidden sm:inline">Variants</span>
          </button>
          {packageId && (
            <button
              type="button"
              onClick={goToReviews}
              aria-label="Reviews"
              title="Reviews"
              className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-content-subtle transition hover:text-content-muted"
            >
              <Star className="h-4 w-4" />
              <span className="hidden sm:inline">Reviews</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadVariants(currentPage, itemsPerPage)}
            aria-label="Refresh variants"
            title="Refresh variants"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface p-3 text-sm font-semibold text-content-muted hover:bg-surface-muted sm:px-3"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            aria-label="Add variant"
            title="Add variant"
            className="page-primary-action"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add variant</span>
          </button>
        </div>
      </div>

      {/* ── Search Toolbar ── */}
      <div className="px-2">
        <div className="flex items-center justify-start gap-2">
          <div className="relative min-w-0 w-full max-w-2xl flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
            <input
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search variants..."
              className="w-full max-w-2xl rounded-xl border border-border bg-surface py-3 pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-border-strong px-3 py-3 text-xs font-semibold text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          <span className="hidden shrink-0 text-sm text-content-subtle sm:block">
            {totalItems} record{totalItems === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* ── Variants table ── */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_10px_30px_rgb(var(--color-canvas)/0.04)]">
        {loading ? (
          <div className="p-12 text-center text-sm text-content-subtle">Loading variants...</div>
        ) : filteredVariants.length === 0 ? (
          <div className="p-12 text-center text-sm text-content-subtle">No variants available.</div>
        ) : (
          <div className="overflow-hidden">
            <div className="overflow-x-auto">
              <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-content-muted">Variant</th>
                    <th className="px-4 py-3 font-semibold text-content-muted">Season</th>
                    <th className="px-4 py-3 font-semibold text-content-muted">Duration</th>
                    <th className="px-4 py-3 font-semibold text-content-muted">Price</th>
                    <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                    <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredVariants.map((variant) => (
                    <tr
                      key={variant.id}
                      onClick={() => goToDetails(variant)}
                      className="cursor-pointer hover:bg-surface-muted"
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                            <Route className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="min-w-0 break-words font-semibold text-content">{variant.name}</span>
                              {variant.is_default && (
                                <span className="inline-flex shrink-0 whitespace-nowrap rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
                                  Default
                                </span>
                              )}
                              {variant.badge && (
                                <span className="inline-flex shrink-0 whitespace-nowrap rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning">
                                  {variant.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-content-subtle">{variant.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-content-muted">
                        {variant.season_name || 'N/A'}
                      </td>
                      <td className="px-4 py-4 text-sm text-content-muted">
                        {variant.duration_days ?? 0}D / {variant.duration_nights ?? 0}N
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-content">
                            ₹{Number(variant.selling_price ?? variant.price ?? 0).toLocaleString('en-IN')}
                          </span>
                          {variant.list_price > (variant.selling_price ?? 0) && (
                            <span className="text-xs text-content-subtle line-through">
                              ₹{Number(variant.list_price).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={[
                            'inline-flex rounded-full border px-3 py-1 text-xs font-semibold',
                            variant.is_active === false
                              ? 'border border-danger bg-danger-soft text-danger'
                              : 'border border-success bg-success-soft text-success',
                          ].join(' ')}
                        >
                          {variant.is_active === false ? 'Inactive' : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end">
                          <ActionMenu
                            menuId={variant.id}
                            actions={[
                              {
                                label: 'View Details',
                                icon: <Eye className="h-4 w-4 text-primary" />,
                                onClick: () => goToDetails(variant),
                              },
                              {
                                label: 'Edit Variant',
                                icon: <Pencil className="h-4 w-4 text-info" />,
                                onClick: () => openEditModal(variant),
                              },
                              {
                                label: 'Delete Variant',
                                icon: <Trash2 className="h-4 w-4 text-danger" />,
                                className: 'text-danger',
                                onClick: () => handleDelete(variant),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></ManagementTable>
            </div>
          </div>
        )}

      </div>

      {/* Pagination */}
      {totalItems > 0 && (
        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          itemsPerPage={itemsPerPage}
          onPageChange={(p) => setCurrentPage(p)}
          onLimitChange={(l) => {
            setItemsPerPage(l);
            setCurrentPage(1);
          }}
        />
      )}

      {/* ── Variant Modal ── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title={editingVariant ? 'Edit tour variant' : 'Add tour variant'}
        icon={CalendarDays}
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                resetForm();
              }}
              className="rounded-2xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="tour-variant-form"
              disabled={saving}
              className="rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingVariant ? 'Save changes' : 'Create variant'}
            </button>
          </div>
        )}
      >
        <form id="tour-variant-form" onSubmit={handleSubmit} className="space-y-5 p-1">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Slug</label>
              <input
                value={formState.slug}
                onChange={(e) => handleFieldChange('slug', e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="variant-slug"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Name</label>
              <input
                value={formState.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Variant name"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Season</label>
              <input
                value={formState.season_name}
                onChange={(e) => handleFieldChange('season_name', e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Monsoon, Winter..."
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Valid from</label>
              <CustomDatePicker
                value={formState.valid_from}
                includeTime={false}
                onChange={(value) => handleFieldChange('valid_from', value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Valid to</label>
              <CustomDatePicker
                value={formState.valid_to}
                includeTime={false}
                onChange={(value) => handleFieldChange('valid_to', value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Duration days</label>
              <input
                type="text"
                inputMode="numeric"
                min="0"
                value={formState.duration_days}
                onChange={(e) => handleFieldChange('duration_days', sanitizeNumericInput(e.target.value))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Duration nights</label>
              <input
                type="text"
                inputMode="numeric"
                min="0"
                value={formState.duration_nights}
                onChange={(e) => handleFieldChange('duration_nights', sanitizeNumericInput(e.target.value))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">List price (₹)</label>
              <input
                type="text"
                inputMode="decimal"
                min="0"
                value={formState.list_price}
                onChange={(e) => handleFieldChange('list_price', sanitizeNumericInput(e.target.value))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="e.g. 15000"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Selling price (₹)</label>
              <input
                type="text"
                inputMode="decimal"
                min="0"
                value={formState.selling_price}
                onChange={(e) => handleFieldChange('selling_price', sanitizeNumericInput(e.target.value))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="e.g. 12999"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Pricing basis</label>
              <input
                value={formState.pricing_basis}
                onChange={(e) => handleFieldChange('pricing_basis', e.target.value)}
                maxLength={50}
                required
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Per person"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Occupancy type</label>
              <input
                value={formState.occupancy_type}
                onChange={(e) => handleFieldChange('occupancy_type', e.target.value)}
                maxLength={100}
                required
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Twin sharing"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Badge</label>
              <input
                value={formState.badge}
                onChange={(e) => handleFieldChange('badge', e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="e.g. Best Seller"
              />
            </div>
            <div className="flex flex-wrap gap-4 md:col-span-2">
              {[
                ['is_default', 'Default variant'],
                ['is_active', 'Active'],
              ].map(([field, label]) => (
                <label
                  key={field}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted px-3 py-3 text-sm text-content-muted"
                >
                  <input
                    type="checkbox"
                    checked={formState[field]}
                    onChange={(e) => handleFieldChange(field, e.target.checked)}
                    className="border h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TourVariant;