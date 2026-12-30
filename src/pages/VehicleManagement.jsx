import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import toast from 'react-hot-toast';
import {
  Plus,
  Car,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  Filter,
  X,
  Check,
} from 'lucide-react';
import Modal from '../component/common/Modal';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import { sanitizeNumericInput } from '../utils/inputValidation';
import SelectField from '../component/common/SelectField';
import Pagination from '../component/common/PaginationComponent';
import ActionMenu from '../component/common/ActionMenu';
import { apiCall, handleApiError } from '../utils/apiCall';
import useDebouncedValue from '../hooks/useDebouncedValue';
import { useEnums } from '../context/EnumsContext';

const defaultForm = {
  name: '',
  vehicle_type: 'ANY',
  registration_number: '',
  capacity: 1,
  is_active: true,
};

const formatDate = (value) => {
  if (!value) return 'N/A';
  try {
    return new Date(value).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return value;
  }
};

const VehicleManagement = () => {
  const { getEnumOptions } = useEnums();
  const vehicleTypeOptions = getEnumOptions('VehicleType');
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteVehicleTarget, setDeleteVehicleTarget] = useState(null);
  const [deletingVehicle, setDeletingVehicle] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [formState, setFormState] = useState(defaultForm);

  const loadVehicles = useCallback(
    async (page = currentPage, limit = itemsPerPage) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), page_size: String(limit) });
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
        if (typeFilter !== 'ALL') params.set('vehicle_type', typeFilter);
        if (statusFilter !== 'ALL') params.set('is_active', String(statusFilter === 'ACTIVE'));
        const response = await apiCall(`/api/v1/admin/vehicles?${params.toString()}`, 'GET');
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload?.message || payload?.detail || 'Unable to fetch vehicles');
        }

        const data = Array.isArray(payload?.data) ? payload.data : [];
        setVehicles(data);

        const meta = payload?.pagination || {};
        setTotalItems(Number(meta.total_items ?? data.length ?? 0));
      } catch (error) {
        handleApiError(error, 'Unable to fetch vehicles');
      } finally {
        setLoading(false);
      }
    },
    [currentPage, itemsPerPage, debouncedSearch, typeFilter, statusFilter]
  );

  useEffect(() => {
    if (debouncedSearch !== searchTerm) return;
    loadVehicles(currentPage, itemsPerPage);
  }, [loadVehicles, currentPage, itemsPerPage, debouncedSearch, searchTerm]);

  const resetForm = () => {
    setFormState(defaultForm);
    setEditingVehicle(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (vehicle) => {
    setEditingVehicle(vehicle);
    setFormState({
      name: vehicle?.name || '',
      vehicle_type: vehicle?.vehicle_type || 'ANY',
      registration_number: vehicle?.registration_number || '',
      capacity: Number(vehicle?.capacity ?? 1),
      is_active: vehicle?.is_active !== false,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const handleFieldChange = (field, value) => {
    setFormState((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);

    try {
      const payload = {
        name: formState.name.trim(),
        vehicle_type: formState.vehicle_type || 'ANY',
        registration_number: formState.registration_number.trim(),
        capacity: Number(formState.capacity) || 1,
      };

      if (editingVehicle) {
        payload.is_active = Boolean(formState.is_active);
      }

      const endpoint = editingVehicle
        ? `/api/v1/admin/vehicles/${editingVehicle.id}`
        : '/api/v1/admin/vehicles';
      const method = editingVehicle ? 'PATCH' : 'POST';

      const response = await apiCall(endpoint, method, payload);
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save vehicle');
      }

      toast.success(
        result?.message || (editingVehicle ? 'Vehicle updated successfully' : 'Vehicle created successfully')
      );
      closeModal();
      await loadVehicles(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, editingVehicle ? 'Unable to update vehicle' : 'Unable to create vehicle');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (vehicle) => {
    setDeleteVehicleTarget(vehicle);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteVehicle = async () => {
    if (!deleteVehicleTarget) return;
    setDeletingVehicle(true);
    try {
      const response = await apiCall(`/api/v1/admin/vehicles/${deleteVehicleTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to delete vehicle');
      }

      toast.success(result?.message || 'Vehicle deleted successfully');
      setIsDeleteModalOpen(false);
      setDeleteVehicleTarget(null);
      await loadVehicles(currentPage, itemsPerPage);
    } catch (error) {
      handleApiError(error, 'Unable to delete vehicle');
    } finally {
      setDeletingVehicle(false);
    }
  };

  const filteredVehicles = vehicles;

  const inputClass =
    'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-success focus:ring-2 focus:ring-success/15';

  const labelClass = 'mb-1.5 block text-sm font-medium text-content-muted';

  return (
    <div className="space-y-3 pb-6">
      <div className="px-2 text-content">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl text-content">
              Vehicles
            </h1>
            <p className="mt-1 text-sm text-content-subtle">
              Manage fleet inventory, availability, pricing, and registration details for your travel services.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Refresh vehicles"
              title="Refresh vehicles"
              onClick={() => loadVehicles(currentPage, itemsPerPage)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-muted p-3 text-sm font-medium text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              aria-label="Add vehicle"
              title="Add vehicle"
              onClick={openCreateModal}
              className="page-primary-action"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add vehicle</span>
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
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search vehicles by name, type, registration..."
              className="w-full max-w-2xl rounded-xl border border-border bg-surface py-3 pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-success focus:ring-2 focus:ring-success/15"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold transition sm:px-4 ${typeFilter !== 'ALL' || statusFilter !== 'ALL' ? 'border border-success bg-success-soft text-success' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filter</span>
            {(typeFilter !== 'ALL' || statusFilter !== 'ALL') && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-success text-xs font-bold text-inverse">
                {[typeFilter !== 'ALL', statusFilter !== 'ALL'].filter(Boolean).length}
              </span>
            )}
          </button>

          {(searchTerm || typeFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setTypeFilter('ALL');
                setStatusFilter('ALL');
                setCurrentPage(1);
              }}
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

      {/* Filter Modal */}
      <Modal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter Vehicles"
        icon={Filter}
        size="sm"
        footer={(
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => {
                setTypeFilter('ALL');
                setStatusFilter('ALL');
                setIsFilterOpen(false);
              }}
              className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setIsFilterOpen(false)}
              className="flex-1 rounded-xl bg-success px-4 py-3 text-sm font-semibold text-inverse hover:bg-success-hover"
            >
              Apply
            </button>
          </div>
        )}
      >
        <div className="space-y-4 p-1">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Vehicle Type</label>
            <SelectField
              options={[{ value: 'ALL', label: 'All Types' }, ...vehicleTypeOptions]}
              value={[{ value: 'ALL', label: 'All Types' }, ...vehicleTypeOptions].find((v) => v.value === typeFilter)}
              onChange={(sel) => {
                setTypeFilter(sel?.value || 'ALL');
                setCurrentPage(1);
              }}
              isSearchable={false}
              placeholder="Filter by type"
              menuPlacement="auto"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-content-muted">Status</label>
            <div className="flex overflow-hidden rounded-xl border border-border">
              {[
                ['ALL', 'All'],
                ['ACTIVE', 'Active'],
                ['INACTIVE', 'Inactive'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setStatusFilter(val);
                    setCurrentPage(1);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold transition ${ statusFilter === val ? 'bg-success text-inverse' : 'bg-surface text-content-muted hover:bg-surface-muted' }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_10px_30px_rgb(var(--color-canvas)/0.04)]">
        {loading ? (
          <div className="flex min-h-[220px] items-center justify-center text-sm text-content-muted">
            Loading vehicles...
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 text-center text-sm text-content-muted">
            <Car className="h-8 w-8 text-content-muted" />
            <p>No vehicles found.</p>
          </div>
        ) : (
          <div className="overflow-hidden">
            <div className="overflow-x-auto">
              <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-muted text-xs uppercase tracking-wide text-content-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Vehicle</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Registration</th>
                    <th className="px-4 py-3 font-semibold">Capacity</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredVehicles.map((vehicle) => (
                    <tr key={vehicle.id} className="hover:bg-surface-muted/70">
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-muted text-content-subtle">
                            <Car className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-content">{vehicle.name || 'Unnamed vehicle'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-content-muted">{vehicle.vehicle_type || 'ANY'}</td>
                      <td className="px-4 py-3 align-top text-content-muted">{vehicle.registration_number || '—'}</td>
                      <td className="px-4 py-3 align-top text-content-muted">{vehicle.capacity ?? 0}</td>
                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${ vehicle.is_active === false ? 'bg-danger-soft text-danger ring-1 ring-danger ring-danger/60' : 'bg-success-soft text-success ring-success ring-success/60' }`}
                        >
                          {vehicle.is_active === false ? 'Inactive' : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top text-content-muted">
                        {formatDate(vehicle.updated_at || vehicle.created_at)}
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <ActionMenu
                          actions={[
                            {
                              label: 'Edit vehicle',
                              icon: <Pencil className="h-4 w-4" />,
                              onClick: () => openEditModal(vehicle),
                            },
                            {
                              label: 'Delete vehicle',
                              icon: <Trash2 className="h-4 w-4" />,
                              onClick: () => handleDelete(vehicle),
                              className: 'text-danger',
                            },
                          ]}
                        />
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
          onPageChange={(page) => setCurrentPage(page)}
          onLimitChange={(limit) => {
            setItemsPerPage(limit);
            setCurrentPage(1);
          }}
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingVehicle ? 'Edit vehicle' : 'Add vehicle'}
        icon={Car}
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vehicle-form"
              disabled={saving}
              className="rounded-xl bg-success px-4 py-3 text-sm font-semibold text-inverse transition hover:bg-success-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (editingVehicle ? 'Saving...' : 'Creating...') : editingVehicle ? 'Save changes' : 'Create vehicle'}
            </button>
          </div>
        )}
      >
        <form id="vehicle-form" onSubmit={handleSubmit} className="space-y-5 p-2">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass}>Vehicle name</label>
              <input
                value={formState.name}
                onChange={(event) => handleFieldChange('name', event.target.value)}
                className={inputClass}
                placeholder="e.g. Toyota Innova"
                required
              />
            </div>
            <div>
              <label className={labelClass}>Registration number</label>
              <input
                value={formState.registration_number}
                onChange={(event) => handleFieldChange('registration_number', event.target.value)}
                className={inputClass}
                placeholder="KA 01 AB 1234"
              />
            </div>
            <div>
              <label className={labelClass}>Vehicle type</label>
              <SelectField
                options={vehicleTypeOptions}
                value={vehicleTypeOptions.find((option) => option.value === formState.vehicle_type) || vehicleTypeOptions[0]}
                onChange={(option) => handleFieldChange('vehicle_type', option?.value || 'ANY')}
                isSearchable={false}
                menuPlacement="auto"
              />
            </div>
            <div>
              <label className={labelClass}>Capacity</label>
              <input
                type="text"
                inputMode="numeric"
                min="1"
                value={formState.capacity}
                onChange={(event) => handleFieldChange('capacity', sanitizeNumericInput(event.target.value))}
                className={inputClass}
              />
            </div>
          </div>

          {editingVehicle && (
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted px-3 py-2">
              <div className="text-sm font-medium text-content-muted">Active status</div>
              <button
                type="button"
                onClick={() => handleFieldChange('is_active', !formState.is_active)}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition ${ formState.is_active ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger' }`}
              >
                {formState.is_active ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                {formState.is_active ? 'Active' : 'Inactive'}
              </button>
            </div>
          )}

        </form>
      </Modal>
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => !deletingVehicle && setIsDeleteModalOpen(false)}
        onConfirm={confirmDeleteVehicle}
        confirming={deletingVehicle}
        itemLabel={deleteVehicleTarget?.name || deleteVehicleTarget?.registration_number || 'this vehicle'}
        title="Delete vehicle"
        message="This vehicle and its associated configuration will be permanently removed."
      />
    </div>
  );
};

export default VehicleManagement;
