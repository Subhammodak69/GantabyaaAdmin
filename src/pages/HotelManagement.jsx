import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ManagementTable from '../component/common/ManagementTable';
import toast from 'react-hot-toast';
import {
  Plus,
  Building2,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  MapPin,
  Filter,
  X,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import Modal from '../component/common/Modal';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import SelectField from '../component/common/SelectField';
import Pagination from '../component/common/PaginationComponent';
import ActionMenu from '../component/common/ActionMenu';
import { apiCall, handleApiError } from '../utils/apiCall';
import { useEnums } from '../context/EnumsContext';

const defaultForm = {
  name: '',
  destination_id: '',
  category: 'BUDGET',
  address: '',
  description: '',
};

const HotelManagement = () => {
  const { getEnumOptions } = useEnums();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryOptions = getEnumOptions('HotelCategory');
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHotel, setEditingHotel] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [destinationFilter, setDestinationFilter] = useState(() => searchParams.get('destination_id') || 'ALL');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingHotel, setDeletingHotel] = useState(false);

  // Form state
  const [formState, setFormState] = useState(defaultForm);
  const [destinations, setDestinations] = useState([]);
  const [destLoading, setDestLoading] = useState(false);

  // Destination map for fast lookup: id -> name
  const destinationMap = useMemo(() => {
    const map = {};
    destinations.forEach((d) => {
      map[d.value] = d.label;
    });
    return map;
  }, [destinations]);

  // Load Hotels from API
  const loadHotels = useCallback(
    async (page = currentPage, limit = itemsPerPage, destinationId = destinationFilter) => {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams({ page, page_size: limit });
        if (destinationId && destinationId !== 'ALL') {
          queryParams.set('destination_id', destinationId);
        }
        const response = await apiCall(`/api/v1/admin/hotels?${queryParams.toString()}`, 'GET');
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload?.message || payload?.detail || 'Unable to fetch hotels');
        }
        const data = Array.isArray(payload?.data) ? payload.data : [];
        setHotels(data);
        if (payload?.pagination) {
          setTotalItems(payload.pagination.total_items ?? data.length);
        } else {
          setTotalItems(data.length);
        }
      } catch (error) {
        handleApiError(error, 'Unable to fetch hotels');
      } finally {
        setLoading(false);
      }
    },
    [currentPage, destinationFilter, itemsPerPage]
  );

  // Load Destinations for Dropdowns
  const loadDestinations = useCallback(async () => {
    setDestLoading(true);
    try {
      const response = await apiCall('/api/v1/admin/destinations?page=1&page_size=100', 'GET');
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        const data = Array.isArray(payload?.data) ? payload.data : [];
        setDestinations(data.map((d) => ({ value: d.id, label: d.name })));
      }
    } catch {
      // silently ignore destination fetch errors
    } finally {
      setDestLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHotels(currentPage, itemsPerPage, destinationFilter);
  }, [loadHotels, currentPage, destinationFilter, itemsPerPage]);

  useEffect(() => {
    const nextDestination = searchParams.get('destination_id') || 'ALL';
    setDestinationFilter((current) => (current === nextDestination ? current : nextDestination));
  }, [searchParams]);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  const syncDestinationFilter = useCallback((nextValue) => {
    const normalized = nextValue && nextValue !== 'ALL' ? nextValue : 'ALL';
    setDestinationFilter(normalized);
    const nextParams = new URLSearchParams(searchParams);
    if (normalized === 'ALL') {
      nextParams.delete('destination_id');
    } else {
      nextParams.set('destination_id', normalized);
    }
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const resetForm = () => {
    setFormState(defaultForm);
    setEditingHotel(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (row) => {
    setEditingHotel(row);
    setFormState({
      name: row?.name || '',
      destination_id: row?.destination_id || '',
      category: row?.category || 'BUDGET',
      address: row?.address || '',
      description: row?.description || '',
    });
    setIsModalOpen(true);
  };

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  // Submit create or update
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      toast.error('Please provide a hotel name');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: formState.name.trim(),
        destination_id: formState.destination_id || null,
        category: formState.category || 'BUDGET',
        address: formState.address.trim(),
        description: formState.description.trim(),
      };

      const endpoint = editingHotel
        ? `/api/v1/admin/hotels/${editingHotel.id}`
        : '/api/v1/admin/hotels';
      const method = editingHotel ? 'PATCH' : 'POST';

      const response = await apiCall(endpoint, method, payload);
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save hotel');
      }

      toast.success(
        result?.message ||
          (editingHotel ? 'Hotel updated successfully' : 'Hotel created successfully')
      );
      setIsModalOpen(false);
      resetForm();
      await loadHotels(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, editingHotel ? 'Unable to update hotel' : 'Unable to create hotel');
    } finally {
      setSaving(false);
    }
  };

  // Delete hotel
  const handleDelete = (row) => {
    setDeleteTarget(row);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteHotel = async () => {
    if (!deleteTarget) return;
    setDeletingHotel(true);
    try {
      const response = await apiCall(`/api/v1/admin/hotels/${deleteTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to delete hotel');
      }
      toast.success(result?.message || 'Hotel deleted successfully');
      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
      await loadHotels(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, 'Unable to delete hotel');
    } finally {
      setDeletingHotel(false);
    }
  };

  // Filtered hotels based on search & selectors
  const filteredHotels = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return hotels.filter((item) => {
      const matchesSearch =
        !term ||
        [item.name, item.address, item.description, item.category]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term);

      const matchesCategory =
        categoryFilter === 'ALL' || item.category?.toUpperCase() === categoryFilter.toUpperCase();

      const matchesDest =
        destinationFilter === 'ALL' || item.destination_id === destinationFilter;

      return matchesSearch && matchesCategory && matchesDest;
    });
  }, [hotels, searchTerm, categoryFilter, destinationFilter]);

  const categoryBadgeColors = {
    BUDGET: 'border bg-success-soft text-success border-success',
    STANDARD: 'border bg-info-soft text-info border-info',
    DELUXE: 'border bg-primary-soft text-primary border-primary',
    LUXURY: 'border bg-primary-soft text-primary border-primary',
    PREMIUM: 'border bg-warning-soft text-warning border-warning',
    RESORT: 'border bg-primary-soft text-primary border-primary',
    HERITAGE: 'border bg-danger-soft text-danger border-danger',
  };

  return (
    <div className="space-y-3 pb-6">
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!deletingHotel) {
            setIsDeleteModalOpen(false);
            setDeleteTarget(null);
          }
        }}
        onConfirm={confirmDeleteHotel}
        title="Delete hotel"
        itemLabel={deleteTarget?.name || 'this hotel'}
        message="This will permanently remove the selected hotel from the system."
        confirming={deletingHotel}
      />

      {/* Header */}
      <div className="px-2 text-content">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl text-content">
              Hotel Management
            </h1>
            <p className="mt-1 text-sm text-content-subtle">
              Manage hotel listings, categories, and destination assignments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Refresh hotels"
              title="Refresh hotels"
              onClick={() => loadHotels(currentPage, itemsPerPage)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-muted p-3 text-sm font-medium text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              aria-label="Add hotel"
              title="Add hotel"
              onClick={openCreateModal}
              className="page-primary-action"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add hotel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="mt-5 px-2">
        <div className="flex items-center justify-start gap-2">
          <div className="relative min-w-0 w-full max-w-2xl flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search hotels..."
              className="w-full max-w-2xl rounded-xl border border-border bg-surface py-3 pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold transition sm:px-4 ${categoryFilter !== 'ALL' || destinationFilter !== 'ALL' ? 'border border-primary bg-primary-soft text-primary' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filter</span>
            {(categoryFilter !== 'ALL' || destinationFilter !== 'ALL') && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">
                {[categoryFilter !== 'ALL', destinationFilter !== 'ALL'].filter(Boolean).length}
              </span>
            )}
          </button>

          {(searchTerm || categoryFilter !== 'ALL' || destinationFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setCategoryFilter('ALL');
                syncDestinationFilter('ALL');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-border-strong px-3 py-3 text-xs font-semibold text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          <span className="hidden shrink-0 text-sm text-content-subtle sm:block">
            {filteredHotels.length} record{filteredHotels.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Filter Modal */}
      <Modal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter Hotels"
        icon={Filter}
        size="sm"
        footer={(
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('ALL');
                syncDestinationFilter('ALL');
                setIsFilterOpen(false);
              }}
              className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setIsFilterOpen(false)}
              className="flex-1 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover"
            >
              Apply
            </button>
          </div>
        )}
      >
        <div className="space-y-4 p-1">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Category</label>
            <SelectField
              options={[{ value: 'ALL', label: 'All Categories' }, ...categoryOptions]}
              value={[{ value: 'ALL', label: 'All Categories' }, ...categoryOptions].find((o) => o.value === categoryFilter)}
              onChange={(sel) => setCategoryFilter(sel?.value || 'ALL')}
              isSearchable={false}
              placeholder="Filter category"
              menuPlacement="auto"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Destination</label>
            <SelectField
              options={[{ value: 'ALL', label: 'All Destinations' }, ...destinations]}
              value={[{ value: 'ALL', label: 'All Destinations' }, ...destinations].find((d) => d.value === destinationFilter)}
              onChange={(sel) => syncDestinationFilter(sel?.value || 'ALL')}
              isLoading={destLoading}
              placeholder="Filter destination"
              menuPlacement="auto"
            />
          </div>
        </div>
      </Modal>

      {/* Hotel Cards / Table */}
      <div className="border overflow-hidden md:rounded-2xl md:border md:border-border md:bg-surface md:shadow-sm border-border bg-surface">
        {loading ? (
          <div className="p-12 text-center text-sm text-content-subtle">
            Loading hotels...
          </div>
        ) : filteredHotels.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Building2 className="h-6 w-6" />
            </div>
            <p className="text-sm text-content-subtle">
              {searchTerm || categoryFilter !== 'ALL' || destinationFilter !== 'ALL'
                ? 'No hotels match your filters.'
                : 'No hotels registered yet.'}
            </p>
            {!searchTerm && categoryFilter === 'ALL' && destinationFilter === 'ALL' && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-inverse hover:bg-primary-hover"
              >
                Add your first hotel
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold text-content-muted">Hotel</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Category</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Destination</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Contact & Address</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                  <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHotels.map((hotel) => {
                  const destName = destinationMap[hotel.destination_id] || '—';
                  const badgeClass =
                    categoryBadgeColors[hotel.category?.toUpperCase()] ||
                    'border bg-surface-muted text-content-muted border-border';

                  return (
                    <tr
                      key={hotel.id}
                      className="hover:bg-surface-muted transition-colors"
                    >
                      {/* Hotel Info */}
                      <td className="px-4 py-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                            <Building2 className="h-5 w-5" />
                          </div>

                          <div className="min-w-0">
                            <h4
                              className="font-semibold text-content truncate max-w-xs"
                            >
                              {hotel.name || 'Untitled Hotel'}
                            </h4>
                            {hotel.description && (
                              <p className="mt-0.5 text-xs text-content-subtle line-clamp-1 max-w-sm">
                                {hotel.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${badgeClass}`}
                        >
                          {hotel.category || 'BUDGET'}
                        </span>
                      </td>

                      {/* Destination */}
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5 text-content">
                          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span className="text-sm font-medium">{destName}</span>
                        </div>
                      </td>

                      {/* Address */}
                      <td className="px-4 py-4 max-w-xs">
                        {hotel.address ? (
                          <p className="text-xs text-content-subtle line-clamp-1">
                            {hotel.address}
                          </p>
                        ) : (
                          <span className="text-xs text-content-subtle italic">No address provided</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className={[
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
                          hotel.is_active === false
                            ? 'border border-danger bg-danger-soft text-danger'
                            : 'border border-success bg-success-soft text-success',
                        ].join(' ')}>
                          {hotel.is_active === false ? <><XCircle className="h-3 w-3" /> Inactive</> : <><CheckCircle2 className="h-3 w-3" /> Active</>}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <ActionMenu
                          menuId={hotel.id}
                          actions={[
                            {
                              label: 'Edit Hotel',
                              icon: <Pencil className="h-4 w-4 text-info" />,
                              onClick: () => openEditModal(hotel),
                            },
                            {
                              label: 'Delete Hotel',
                              icon: <Trash2 className="h-4 w-4 text-danger" />,
                              onClick: () => handleDelete(hotel),
                              danger: true,
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></ManagementTable>
          </div>
        )}

      </div>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={itemsPerPage}
        onPageChange={(page) => setCurrentPage(page)}
        onLimitChange={(size) => {
          setItemsPerPage(size);
          setCurrentPage(1);
        }}
      />

      {/* Create / Edit Modal using Modal's standard footer prop */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          if (!saving) {
            setIsModalOpen(false);
            resetForm();
          }
        }}
        title={editingHotel ? 'Edit Hotel' : 'Add New Hotel'}
        icon={Building2}
        size="2xl"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                resetForm();
              }}
              className="rounded-2xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="hotel-form"
              disabled={saving}
              className="rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 transition"
            >
              {saving ? 'Saving...' : editingHotel ? 'Save changes' : 'Create hotel'}
            </button>
          </div>
        )}
      >
        <form id="hotel-form" onSubmit={handleSubmit} className="space-y-4 p-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Hotel Name */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">
                Hotel name <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                placeholder="e.g. Grand Palace Resort"
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            {/* Destination */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Destination</label>
              <SelectField
                options={destinations}
                isLoading={destLoading}
                placeholder={destLoading ? 'Loading destinations...' : 'Select destination'}
                value={destinations.find((d) => d.value === formState.destination_id) || null}
                onChange={(selected) => handleFieldChange('destination_id', selected ? selected.value : '')}
                isClearable
                menuPlacement="auto"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Category */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Category</label>
              <SelectField
                options={categoryOptions}
                value={categoryOptions.find((c) => c.value === formState.category) || null}
                onChange={(selected) => handleFieldChange('category', selected?.value || 'BUDGET')}
                isSearchable={false}
                placeholder="Select category"
                menuPlacement="auto"
              />
            </div>

          </div>

          {/* Address */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Full address</label>
            <textarea
              rows={2}
              value={formState.address}
              onChange={(e) => handleFieldChange('address', e.target.value)}
              placeholder="e.g. Mall Road, Near Clock Tower, Manali, HP 175131"
              className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          {/* Description */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Description & amenities</label>
            <textarea
              rows={3}
              value={formState.description}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              placeholder="Describe room amenities, dining, location perks, view, check-in policy..."
              className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

        </form>
      </Modal>
    </div>
  );
};

export default HotelManagement;
