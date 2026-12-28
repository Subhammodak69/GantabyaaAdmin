import React, { useCallback, useEffect, useRef, useState } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  Mail,
  Phone,
  UserCheck,
  Eye,
  Filter,
  X,
} from 'lucide-react';
import Modal from '../component/common/Modal';
import PhoneInput from '../component/common/PhoneInput';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import DragDropUpload from '../component/common/DragDropUpload';
import SelectField from '../component/common/SelectField';
import ActionMenu from '../component/common/ActionMenu';
import Pagination from '../component/common/PaginationComponent';
import { apiCall, handleApiError } from '../utils/apiCall';
import { useEnums } from '../context/EnumsContext';
import { useAuth } from '../context/AuthContext';

// ─── Constants ────────────────────────────────────────────────────────────────

const defaultForm = {
  name: '',
  mobile: '',
  email: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_mobile: '',
  profile_pic: '',
  source: 'WEBSITE',
  is_active: true,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (value) => {
  if (!value) return 'N/A';
  try {
    return new Date(value).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
    });
  } catch {
    return value;
  }
};

const getInitials = (name = '') =>
  name
    .split('')
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

const sourceColors = {
  WEBSITE: 'bg-info-soft text-info',
  WHATSAPP: 'bg-success-soft text-success',
  PHONE: 'bg-warning-soft text-warning',
  EMAIL: 'bg-primary-soft text-primary',
  OFFLINE: 'bg-surface-muted text-content-muted',
  IMPORT: 'bg-warning-soft text-warning',
  REFERRAL: 'bg-primary-soft text-primary',
  OTHER: 'bg-surface-muted text-content-muted',
};

// ─── Main Component ───────────────────────────────────────────────────────────

const CustomerManagement = () => {
  const { getEnumOptions } = useEnums();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const sourceOptions = getEnumOptions('LeadSource');
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // pagination (server-side)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [, setTotalPages] = useState(1);

  // filters
  const [searchTerm, setSearchTerm] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState('');   // '' | 'true' | 'false'
  const searchDebounceRef = useRef(null);

  // modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState(false);
  const [formState, setFormState] = useState(defaultForm);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // ── API ──────────────────────────────────────────────────────────────────────

  const loadCustomers = useCallback(async (page = currentPage, search = searchTerm, active = isActiveFilter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, page_size: pageSize });
      if (search) params.set('search', search);
      if (active !== '') params.set('is_active', active);

      const response = await apiCall(`/api/v1/admin/customers?${params}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to fetch customers');
      }
      setCustomers(Array.isArray(payload?.data) ? payload.data : []);
      if (payload?.pagination) {
        setTotalItems(payload.pagination.total_items ?? 0);
        setTotalPages(payload.pagination.total_pages ?? 1);
      }
    } catch (error) {
      handleApiError(error, 'Unable to load customers');
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchTerm, isActiveFilter]);

  useEffect(() => {
    loadCustomers(currentPage, searchTerm, isActiveFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize, isActiveFilter]);

  // Debounce search
  const handleSearchChange = (value) => {
    setSearchTerm(value);
    clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setCurrentPage(1);
      loadCustomers(1, value, isActiveFilter);
    }, 400);
  };

  const handleActiveFilterChange = (value) => {
    setIsActiveFilter(value);
    setCurrentPage(1);
  };

  const resetForm = () => {
    setFormState(defaultForm);
    setEditingCustomer(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const openEditModal = (customer) => {
    setEditingCustomer(customer);
    setFormState({
      name: customer.name || '',
      mobile: customer.mobile || '',
      email: customer.email || '',
      address: customer.address || '',
      emergency_contact_name: customer.emergency_contact_name || '',
      emergency_contact_mobile: customer.emergency_contact_mobile || '',
      profile_pic: customer.profile_pic || '',
      source: customer.source || 'WEBSITE',
      is_active: customer.is_active !== false,
    });
    setIsFormOpen(true);
  };

  const closeModal = () => {
    resetForm();
    setIsFormOpen(false);
  };

  const handleFieldChange = (field, value) => {
    setFormState((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formState.name.trim()) {
      toast.error('Customer name is required');
      return;
    }
    setSaving(true);
    const body = {
      name: formState.name.trim(),
      mobile: formState.mobile?.trim() || '',
      email: formState.email?.trim() || '',
      address: formState.address?.trim() || '',
      emergency_contact_name: formState.emergency_contact_name?.trim() || '',
      emergency_contact_mobile: formState.emergency_contact_mobile?.trim() || '',
      profile_pic: formState.profile_pic || '',
      source: formState.source || 'WEBSITE',
      is_active: Boolean(formState.is_active),
    };

    try {
      const endpoint = editingCustomer
        ? `/api/v1/admin/customers/${editingCustomer.id}`
        : '/api/v1/admin/customers';
      const method = editingCustomer ? 'PATCH' : 'POST';
      const response = await apiCall(endpoint, method, body);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to save customer');
      }
      toast.success(result?.message || (editingCustomer ? 'Customer updated successfully' : 'Customer created successfully'));
      closeModal();
      loadCustomers(1, searchTerm, isActiveFilter);
      setCurrentPage(1);
    } catch (error) {
      handleApiError(error, editingCustomer ? 'Unable to update customer' : 'Unable to create customer');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (customer) => {
    setDeleteTarget(customer);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeletingCustomer(true);
    try {
      const response = await apiCall(`/api/v1/admin/customers/${deleteTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.message || result?.detail || 'Unable to delete customer');
      }
      toast.success(result?.message || 'Customer deleted successfully');
      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
      loadCustomers(currentPage, searchTerm, isActiveFilter);
    } catch (error) {
      handleApiError(error, 'Unable to delete customer');
    } finally {
      setDeletingCustomer(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-3 pb-6">
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!deletingCustomer) {
            setIsDeleteModalOpen(false);
            setDeleteTarget(null);
          }
        }}
        onConfirm={confirmDeleteCustomer}
        title="Delete customer"
        itemLabel={deleteTarget?.name || 'this customer'}
        message="This will permanently remove the selected customer from the system."
        confirming={deletingCustomer}
      />

      {/* Page header */}
      <div className="px-2 text-content">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl text-content">
              Customer Management
            </h1>
            <p className="mt-1 text-sm text-content-subtle">
              View, create and manage all traveller customer accounts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Refresh customers"
              title="Refresh customers"
              onClick={() => loadCustomers(currentPage, searchTerm, isActiveFilter)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-muted p-3 text-sm font-medium text-content-muted hover:bg-surface-muted sm:px-3"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              aria-label="Add customer"
              title="Add customer"
              onClick={openCreateModal}
              className="page-primary-action"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add customer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-4 px-2">
        <div className="flex items-center justify-start gap-2">
          <div className="relative min-w-0 w-full max-w-2xl flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
            <input
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by name, email, mobile…"
              className="w-full max-w-2xl rounded-xl border border-border bg-surface-muted py-3 pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold transition sm:px-4 ${isActiveFilter !== '' ? 'border border-primary bg-primary-soft text-primary' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filter</span>
            {isActiveFilter !== '' && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">1</span>
            )}
          </button>
          {(searchTerm || isActiveFilter !== '') && (
            <button
              type="button"
              onClick={() => { handleSearchChange(''); handleActiveFilterChange(''); }}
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
        title="Filter Customers"
        icon={Filter}
        size="sm"
        footer={(
          <div className="flex w-full gap-3">
            <button type="button" onClick={() => { handleActiveFilterChange(''); setIsFilterOpen(false); }} className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted">Clear all</button>
            <button type="button" onClick={() => setIsFilterOpen(false)} className="flex-1 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover">Apply</button>
          </div>
        )}
      >
        <div className="space-y-4 p-1">
          <div>
            <label className="mb-2 block text-sm font-medium text-content-muted">Account Status</label>
            <div className="flex overflow-hidden rounded-xl border border-border">
              {[['', 'All'], ['true', 'Active'], ['false', 'Inactive']].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleActiveFilterChange(val)}
                  className={`flex-1 py-3 text-sm font-medium transition ${ isActiveFilter === val ? 'bg-primary text-inverse' : 'bg-surface text-content-muted hover:bg-surface-muted' }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface md:rounded-2xl md:shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center p-16 text-sm text-content-subtle">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading customers…
          </div>
        ) : customers.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 gap-3 text-content-subtle">
            <Users className="h-10 w-10 opacity-30" />
            <p className="text-sm">No customers found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold text-content-muted">Customer</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Contact</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Source</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                  <th className="px-4 py-3 font-semibold text-content-muted">Joined</th>
                  <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {customers.map((customer) => (
                  <tr
                    key={customer.id}
                    onClick={() => navigate(`/customers/${customer.id}`, { state: { customer } })}
                    className="cursor-pointer transition-colors hover:bg-primary-soft/50"
                  >
                    {/* Avatar + name */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        {customer.profile_pic ? (
                          <img
                            src={customer.profile_pic}
                            alt={customer.name}
                            className="h-10 w-10 rounded-full object-cover ring-2 ring-primary ring-primary/50"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary text-sm font-bold text-inverse">
                            {getInitials(customer.name) || 'C'}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-content">{customer.name || 'Unnamed'}</div>
                          <div className="text-xs text-content-subtle">{customer.customer_code || '—'}</div>
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="px-4 py-4">
                      <div className="space-y-1 text-xs text-content-muted">
                        <div className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" /><span>{customer.email || 'N/A'}</span></div>
                        <div className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 shrink-0" /><span>{customer.mobile || 'N/A'}</span></div>
                      </div>
                    </td>

                    {/* Source */}
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${sourceColors[customer.source] || sourceColors.OTHER}`}>
                        {customer.source || 'N/A'}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${customer.is_active === false ? 'border border-danger bg-danger-soft text-danger' : 'border border-success bg-success-soft text-success'}`}>
                        {customer.is_active === false ? 'Inactive' : 'Active'}
                      </span>
                    </td>

                    {/* Joined */}
                    <td className="px-4 py-4 text-xs text-content-subtle">
                      {formatDate(customer.created_at)}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end">
                        <ActionMenu
                          menuId={customer.id}
                          actions={[
                            {
                              label: 'View Details',
                              icon: <Eye className="h-4 w-4 text-primary" />,
                              onClick: () => navigate(`/customers/${customer.id}`, { state: { customer } }),
                            },
                            {
                              label: 'Edit Customer',
                              icon: <Pencil className="h-4 w-4 text-info" />,
                              onClick: () => openEditModal(customer),
                            },
                            ...(isAdmin ? [{
                              label: 'Delete Customer',
                              icon: <Trash2 className="h-4 w-4 text-danger" />,
                              className: 'text-danger hover:text-danger',
                              onClick: () => handleDelete(customer),
                            }] : []),
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></ManagementTable>
          </div>
        )}

      </div>

      <Pagination
        currentPage={currentPage}
        totalItems={totalItems}
        itemsPerPage={pageSize}
        onPageChange={(page) => setCurrentPage(page)}
        onLimitChange={(limit) => {
          setPageSize(limit);
          setCurrentPage(1);
        }}
      />

      {/* Create / Edit modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={closeModal}
        title={editingCustomer ? 'Edit customer' : 'Add new customer'}
        icon={Users}
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-2xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="customer-form"
              disabled={saving}
              className="rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving…' : editingCustomer ? 'Save changes' : 'Create customer'}
            </button>
          </div>
        )}
      >
        <form id="customer-form" onSubmit={handleSubmit} className="space-y-5 p-1">
          <div className="grid gap-5 md:grid-cols-2">
            {/* Name */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">
                Full name <span className="text-danger">*</span>
              </label>
              <input
                value={formState.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary"
                placeholder="Enter full name"
                maxLength={100}
                required
              />
            </div>

            {/* Source */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Source</label>
              <SelectField
                options={sourceOptions}
                value={sourceOptions.find((o) => o.value === formState.source) || null}
                onChange={(selected) => handleFieldChange('source', selected?.value || 'WEBSITE')}
                isSearchable={false}
                placeholder="Select source"
                menuPlacement="auto"
              />
            </div>

            {/* Mobile */}
            <div>
              <label htmlFor="customer-mobile" className="mb-1.5 block text-sm font-medium text-content-muted">Mobile</label>
              <PhoneInput
                id="customer-mobile"
                label="Mobile"
                value={formState.mobile}
                onChange={(value) => handleFieldChange('mobile', value)}
              />
            </div>

            {/* Email */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Email</label>
              <input
                type="email"
                value={formState.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary"
                placeholder="customer@email.com"
                maxLength={255}
              />
            </div>

            {/* Address */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Address</label>
              <input
                value={formState.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary"
                placeholder="Street, City, State"
                maxLength={255}
              />
            </div>

            {/* Emergency name */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Emergency contact name</label>
              <input
                value={formState.emergency_contact_name}
                onChange={(e) => handleFieldChange('emergency_contact_name', e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary"
                placeholder="Contact person name"
                maxLength={100}
              />
            </div>

            {/* Emergency mobile */}
            <div>
              <label htmlFor="customer-emergency-mobile" className="mb-1.5 block text-sm font-medium text-content-muted">Emergency contact mobile</label>
              <PhoneInput
                id="customer-emergency-mobile"
                label="Emergency contact mobile"
                value={formState.emergency_contact_mobile}
                onChange={(value) => handleFieldChange('emergency_contact_mobile', value)}
              />
            </div>

            {/* Status toggles */}
            <div className="flex items-center gap-6 md:col-span-2">
              <label className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted px-3 py-3 text-sm text-content-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.is_active}
                  onChange={(e) => handleFieldChange('is_active', e.target.checked)}
                  className="border h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                />
                <UserCheck className="h-4 w-4" />
                Active account
              </label>
            </div>

            {/* Profile picture */}
            <div className="md:col-span-2">
              <DragDropUpload
                label="Profile picture"
                value={formState.profile_pic}
                onChange={(url) => handleFieldChange('profile_pic', url)}
                helperText="Recommended: square image, JPG or PNG"
                accept="image/*"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CustomerManagement;
