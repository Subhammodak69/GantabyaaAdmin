import React, { useCallback, useEffect, useState } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  User,
  FileText,
  HelpCircle,
  Plane,
  Star,
  Share2,
  Receipt,
  Mail,
  Phone,
  UserCheck,
  Pencil,
  Trash2,
  Plus,
  RefreshCw,
  CalendarDays,
  Eye,
  Download,
  Heart,
  BookOpen,
} from 'lucide-react';
import Modal from '../component/common/Modal';
import PhoneInput from '../component/common/PhoneInput';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import DragDropUpload from '../component/common/DragDropUpload';
import MediaPreviewModal from '../component/common/MediaPreviewModal';
import MediaViewerModal from '../component/common/MediaViewerModal';
import SelectField from '../component/common/SelectField';
import ActionMenu from '../component/common/ActionMenu';
import DocumentListItem from '../component/common/DocumentListItem';
import PrivateDocumentPreview from '../component/common/PrivateDocumentPreview';
import Pagination from '../component/common/PaginationComponent';
import { apiCall, handleApiError } from '../utils/apiCall';
import { useEnums } from '../context/EnumsContext';
import { useAuth } from '../context/AuthContext';
import { downloadPrivateDocument } from '../hooks/usePrivateDocumentFile';

// ─── Constants ────────────────────────────────────────────────────────────────

const TABS = [
  { key: 'details', label: 'Details', icon: User },
  { key: 'documents', label: 'Documents', icon: FileText, tabParam: 'documents' },
  { key: 'enquiries', label: 'Enquiries', icon: HelpCircle, tabParam: 'enquiry' },
  { key: 'tours', label: 'Trips & Tours', icon: Plane, tabParam: 'tours' },
  { key: 'reviews', label: 'Reviews', icon: Star, tabParam: 'review' },
  { key: 'referrals', label: 'Refers', icon: Share2, tabParam: 'referral' },
  { key: 'wishlist', label: 'Wishlist', icon: Heart, tabParam: 'wishlist' },
  { key: 'invoices', label: 'Invoices', icon: Receipt, tabParam: 'invoice' },
  { key: 'ledger', label: 'Ledger', icon: BookOpen, tabParam: 'ledger' },
];

const sourceColors = {
  WEBSITE: 'border border-info bg-info-soft text-info',
  WHATSAPP: 'border border-success bg-success-soft text-success',
  PHONE: 'border border-warning bg-warning-soft text-warning',
  EMAIL: 'border border-primary bg-primary-soft text-primary',
  OFFLINE: 'border border-border bg-surface-muted text-content-muted',
  IMPORT: 'border border-warning bg-warning-soft text-warning',
  REFERRAL: 'border border-primary bg-primary-soft text-primary',
  OTHER: 'border border-border bg-surface-muted text-content-muted',
};

const handleDocumentDownload = async (doc) => {
  try {
    await downloadPrivateDocument(doc);
  } catch (error) {
    handleApiError(error, 'Unable to download document');
  }
};

const statusColors = {
  NEW: 'border bg-info-soft text-info border-info',
  PENDING: 'border bg-warning-soft text-warning border-warning',
  CONFIRMED: 'border bg-success-soft text-success border-success',
  COMPLETED: 'border bg-success-soft text-success border-success',
  CANCELLED: 'border bg-danger-soft text-danger border-danger',
  CONVERTED: 'border bg-success-soft text-success border-success',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

const formatShortDate = (value) => {
  if (!value) return 'N/A';
  try {
    return new Date(value).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return value;
  }
};

const getInitials = (name = '') =>
  name
    .split('')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

const formatTabValue = (value) => {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map((item) => (typeof item === 'object' ? JSON.stringify(item) : item)).join(', ') || '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const formatCurrencyAmount = (value, currency = 'INR') => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return formatTabValue(value);
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
};

const parseCostBreakdown = (value) => {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
};

const getInvoiceStatusClass = (status = '') => {
  const normalized = status.toUpperCase();
  if (['PAID', 'COMPLETED'].includes(normalized)) return 'bg-success-soft text-success';
  if (normalized.includes('CANCEL')) return 'bg-danger-soft text-danger';
  if (normalized.includes('PARTIAL') || normalized.includes('PENDING') || normalized.includes('DUE')) return 'bg-warning-soft text-warning';
  return 'bg-surface-muted text-content-muted';
};

const CustomerEmptyState = ({ icon: Icon = FileText, title, description, action }) => (
  <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-muted/40 px-5 py-8 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Icon className="h-6 w-6" /></span>
    <h3 className="mt-4 text-sm font-semibold text-content">{title}</h3>
    <p className="mt-1 max-w-md text-xs leading-5 text-content-subtle">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

const CustomerTabSkeleton = () => (
  <div className="space-y-3" aria-label="Loading customer records">
    {[0, 1, 2].map((item) => (
      <div key={item} className="flex animate-pulse items-center gap-3 rounded-2xl border border-border p-4">
        <div className="h-10 w-10 rounded-xl bg-surface-muted" />
        <div className="flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-surface-muted" /><div className="h-2.5 w-2/3 rounded bg-surface-muted" /></div>
        <div className="h-8 w-20 rounded-lg bg-surface-muted" />
      </div>
    ))}
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

const CustomerDetails = () => {
  const { getEnumOptions } = useEnums();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const sourceOptions = getEnumOptions('LeadSource');
  const { customerId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [customer, setCustomer] = useState(location.state?.customer || null);
  const [activeTab, setActiveTab] = useState('details');
  const [loading, setLoading] = useState(!customer);
  const [tabLoading, setTabLoading] = useState(false);
  const [tabPage, setTabPage] = useState(1);
  const [tabPageSize, setTabPageSize] = useState(10);
  const [tabError, setTabError] = useState('');
  const [tabData, setTabData] = useState({});
  const [tabPagination, setTabPagination] = useState({});

  // Edit Modal State
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    mobile: '',
    email: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_mobile: '',
    profile_pic: '',
    source: 'WEBSITE',
    is_active: true,
  });

  // Row Details Modals
  const [previewDoc, setPreviewDoc] = useState(null);
  const [isDocumentUploadOpen, setIsDocumentUploadOpen] = useState(false);
  const [documentUploadSaving, setDocumentUploadSaving] = useState(false);
  const [documentUploadForm, setDocumentUploadForm] = useState({
    file: '',
    file_name: '',
    document_type: 'ID_PROOF',
    title: '',
    description: '',
  });
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [selectedReview, setSelectedReview] = useState(null);
  const [selectedReferral, setSelectedReferral] = useState(null);

  // ── Load Customer Profile ────────────────────────────────────────────────────

  const loadCustomer = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const response = await apiCall(`/api/v1/admin/customers/${customerId}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to load customer details');
      }
      const custData = payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
        ? (payload.data.customer || payload.data)
        : payload?.data || null;
      setCustomer(custData);
    } catch (error) {
      handleApiError(error, 'Unable to fetch customer profile');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  // ── Load Tab Data (extracts data.items cleanly) ──────────────────────────────

  const loadTabData = useCallback(async (tabKey, page = tabPage, pageSize = tabPageSize) => {
    const tabConfig = TABS.find((t) => t.key === tabKey);
    if (!tabConfig || !tabConfig.tabParam || !customerId) return;

    setTabLoading(true);
    setTabError('');
    try {
      const params = new URLSearchParams({
        tab: tabConfig.tabParam,
        page: String(page),
        page_size: String(pageSize),
      });
      const endpoint = `/api/v1/admin/customers/${customerId}?${params}`;
      const response = await apiCall(endpoint, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.success === false) {
        throw new Error(payload?.message || payload?.detail || `Unable to load ${tabConfig.label.toLowerCase()}`);
      }

      const result = payload?.data;
      const rawItems = Array.isArray(result)
        ? result
        : Array.isArray(result?.items)
          ? result.items
          : Array.isArray(result?.[tabConfig.tabParam])
            ? result[tabConfig.tabParam]
            : Array.isArray(result?.data)
              ? result.data
              : [];
      const pagination = result?.pagination || result?.meta || payload?.pagination || payload?.meta || {};
      const totalItems = Number(pagination.total_items ?? pagination.total ?? pagination.count ?? result?.total_items ?? result?.total ?? rawItems.length);
      const responsePageSize = Number(pagination.page_size ?? pagination.limit ?? result?.page_size ?? pageSize) || pageSize;
      const totalPages = Number(pagination.total_pages ?? result?.total_pages) || Math.ceil(totalItems / responsePageSize) || 1;

      setTabData((previous) => ({ ...previous, [tabKey]: rawItems }));
      setTabPagination((previous) => ({
        ...previous,
        [tabKey]: {
          page: Number(pagination.current_page ?? pagination.page ?? result?.page ?? page) || page,
          page_size: responsePageSize,
          total_items: totalItems,
          total_pages: totalPages,
        },
      }));
    } catch (error) {
      setTabError(error.message || `Unable to load ${tabConfig.label.toLowerCase()}`);
    } finally {
      setTabLoading(false);
    }
  }, [customerId, tabPage, tabPageSize]);

  const handleDocumentUpload = async (event) => {
    event.preventDefault();
    if (!documentUploadForm.file || !documentUploadForm.title.trim()) {
      toast.error('Title and document file are required');
      return;
    }

    setDocumentUploadSaving(true);
    try {
      const response = await apiCall('/api/v1/admin/documents', 'POST', {
        customer_id: customerId,
        file: documentUploadForm.file,
        file_name: documentUploadForm.file_name || 'document',
        document_type: documentUploadForm.document_type,
        title: documentUploadForm.title,
        description: documentUploadForm.description || '',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to upload document');
      }

      toast.success('Document uploaded successfully');
      setIsDocumentUploadOpen(false);
      setDocumentUploadForm({ file: '', file_name: '', document_type: 'ID_PROOF', title: '', description: '' });
      await loadTabData('documents');
    } catch (error) {
      handleApiError(error, 'Unable to upload document');
    } finally {
      setDocumentUploadSaving(false);
    }
  };

  const closeDocumentUpload = () => {
    setIsDocumentUploadOpen(false);
    setDocumentUploadForm({ file: '', file_name: '', document_type: 'ID_PROOF', title: '', description: '' });
  };

  useEffect(() => {
    if (activeTab !== 'details') {
      loadTabData(activeTab, tabPage, tabPageSize);
    }
  }, [activeTab, tabPage, tabPageSize, loadTabData]);

  // ── Edit Handlers ────────────────────────────────────────────────────────────

  const openEditModal = () => {
    if (!customer) return;
    setEditForm({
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
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      toast.error('Customer name is required');
      return;
    }
    setSaving(true);
    const body = {
      name: editForm.name.trim(),
      mobile: editForm.mobile?.trim() || '',
      email: editForm.email?.trim() || '',
      address: editForm.address?.trim() || '',
      emergency_contact_name: editForm.emergency_contact_name?.trim() || '',
      emergency_contact_mobile: editForm.emergency_contact_mobile?.trim() || '',
      profile_pic: editForm.profile_pic || '',
      source: editForm.source || 'WEBSITE',
      is_active: Boolean(editForm.is_active),
    };

    try {
      const response = await apiCall(`/api/v1/admin/customers/${customerId}`, 'PATCH', body);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to update customer');
      }
      toast.success(payload?.message || 'Customer updated successfully');
      setIsEditOpen(false);
      loadCustomer();
    } catch (error) {
      handleApiError(error, 'Unable to update customer');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!isAdmin) return;
    setDeleteTarget(customer);
    setIsDeleteModalOpen(true);
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await apiCall(`/api/v1/admin/customers/${customerId}`, 'DELETE');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.message || payload?.detail || 'Unable to delete customer');
      }
      toast.success(payload?.message || 'Customer deleted successfully');
      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
      navigate('/customers');
    } catch (error) {
      handleApiError(error, 'Unable to delete customer');
    } finally {
      setDeleting(false);
    }
  };

  const activeTabConfig = TABS.find((tab) => tab.key === activeTab) || TABS[0];
  const ActiveTabIcon = activeTabConfig.icon;
  const activeTabHasData = Object.prototype.hasOwnProperty.call(tabData, activeTab);
  const activeTabLoading = activeTab !== 'details' && (tabLoading || (!activeTabHasData && !tabError));

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4 pb-12">
      <header className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button type="button" onClick={() => navigate('/customers')} className="shrink-0 rounded-xl border border-border p-2 text-content-muted transition hover:bg-surface-muted" aria-label="Back to customers">
              <ArrowLeft className="h-5 w-5" />
            </button>
            {customer?.profile_pic ? (
              <MediaPreviewModal src={customer.profile_pic} alt={customer.name} type="image" thumbnailClassName="h-14 w-14 rounded-2xl object-cover" className="block shrink-0" />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-lg font-bold text-primary">{getInitials(customer?.name) || 'C'}</div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">{customer?.customer_code || 'Customer profile'}</p>
                <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide ${customer?.is_active === false ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'}`}>{customer?.is_active === false ? 'Inactive' : 'Active account'}</span>
                <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide ${sourceColors[customer?.source] || sourceColors.OTHER}`}>{customer?.source || 'Source unavailable'}</span>
              </div>
              <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-content sm:text-2xl">{customer?.name || 'Customer Details'}</h1>
              <p className="mt-1 truncate text-xs text-content-subtle">{customer?.email || 'No email on file'}{customer?.mobile ? ` · ${customer.mobile}` : ''}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pl-11 sm:pl-14 lg:pl-0">
            <button type="button" onClick={openEditModal} aria-label="Edit profile" title="Edit profile" className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-content-muted transition hover:bg-surface-muted">
              <Pencil className="h-4 w-4 text-primary" /><span>Edit profile</span>
            </button>
            {isAdmin && (
              <button type="button" onClick={handleDelete} disabled={deleting} aria-label="Delete customer" title="Delete customer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-danger bg-danger-soft px-3 text-sm font-semibold text-danger transition hover:bg-danger-soft disabled:opacity-60">
                <Trash2 className="h-4 w-4" /><span>{deleting ? 'Deleting...' : 'Delete'}</span>
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-4">
          {[
            { label: 'Customer code', value: customer?.customer_code || '—', icon: User },
            { label: 'Customer since', value: formatShortDate(customer?.created_at), icon: CalendarDays },
            { label: 'Email contact', value: customer?.email || 'Not provided', icon: Mail },
            { label: 'Mobile contact', value: customer?.mobile || 'Not provided', icon: Phone },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex min-w-0 items-center gap-2.5 bg-surface-muted/40 px-4 py-3">
              <Icon className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-wide text-content-subtle">{label}</p><p className="truncate text-xs font-semibold text-content">{value}</p></div>
            </div>
          ))}
        </div>
      </header>

      <div className="space-y-4">
        <nav aria-label="Customer sections">
          <div role="tablist" aria-label="Customer details sections" className="overflow-x-auto border-b border-border">
            <div className="flex min-w-max items-center gap-1">
              {TABS.map(({ key, label }) => (
                <button
                  key={key}
                  id={`customer-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  aria-controls="customer-tab-panel"
                  tabIndex={activeTab === key ? 0 : -1}
                  onClick={() => {
                    setActiveTab(key);
                    setTabPage(1);
                    setTabError('');
                  }}
                  aria-label={label}
                  title={label}
                  className={`relative flex min-h-11 items-center whitespace-nowrap px-4 text-xs font-medium transition ${activeTab === key ? 'text-primary after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary' : 'text-content-subtle hover:text-content-muted'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </nav>

        {/* ── Main Tab Content Panel ── */}
        <div id="customer-tab-panel" role="tabpanel" aria-labelledby={`customer-tab-${activeTab}`} tabIndex={0} className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><ActiveTabIcon className="h-4 w-4" /></span>
              <div><h2 className="text-base font-bold text-content">{activeTabConfig.label}</h2><p className="mt-0.5 text-xs text-content-subtle">{activeTab === 'details' ? 'Profile, contact, and account information' : `Customer ${activeTabConfig.label.toLowerCase()} and activity`}</p></div>
            </div>
            <button
              type="button"
              onClick={activeTab === 'details' ? loadCustomer : () => loadTabData(activeTab)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-content-muted transition hover:bg-surface-muted"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading || tabLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {tabError && activeTab !== 'details' && (
            <p role="alert" className="mb-4 rounded-lg border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
              {tabError}
            </p>
          )}

          {loading && activeTab === 'details' && (
            <div className="space-y-4" aria-label="Loading customer details">
              <div className="flex animate-pulse items-center gap-4 rounded-2xl border border-border p-4"><div className="h-16 w-16 rounded-2xl bg-surface-muted" /><div className="flex-1 space-y-2"><div className="h-4 w-1/3 rounded bg-surface-muted" /><div className="h-3 w-1/2 rounded bg-surface-muted" /></div></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-surface-muted" />)}</div>
            </div>
          )}
          {!loading && !customer && activeTab === 'details' && <CustomerEmptyState icon={User} title="Customer profile unavailable" description="The customer details could not be displayed. Refresh to try loading the profile again." action={<button type="button" onClick={loadCustomer} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button>} />}

          {/* ── TAB 1: DETAILS ── */}
          {activeTab === 'details' && !loading && customer && (
            <div className="space-y-6">
              {/* Profile summary header row */}
              <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex items-center gap-4">
                  {customer?.profile_pic ? (
                    <MediaPreviewModal
                      src={customer.profile_pic}
                      alt={customer.name}
                      type="image"
                      thumbnailClassName="h-16 w-16 rounded-2xl object-cover"
                      className="block shrink-0"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-xl font-bold text-primary">
                      {getInitials(customer?.name) || 'C'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold text-content">{customer?.name || 'Customer'}</h3>
                    <p className="mt-1 truncate text-sm text-content-subtle">{customer?.email || 'No email on file'} · {customer?.mobile || 'No mobile on file'}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {customer?.email && (
                    <a
                      href={`mailto:${customer.email}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-content-muted transition hover:bg-surface-muted"
                    >
                      <Mail className="h-3.5 w-3.5 text-primary" />
                      Email
                    </a>
                  )}
                  {customer?.mobile && (
                    <a
                      href={`tel:${customer.mobile}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-content-muted transition hover:bg-surface-muted"
                    >
                      <Phone className="h-3.5 w-3.5 text-success" />
                      Call
                    </a>
                  )}
                </div>
              </div>

              <div className="grid gap-3 xl:grid-cols-3">
                <section className="rounded-2xl border border-border bg-surface p-4">
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-content-subtle">Personal & Contact Information</h4>
                  <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Full Name</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.name || '—'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Email Address</dt><dd className="mt-1 break-words text-sm font-semibold text-primary">{customer?.email ? <a href={`mailto:${customer.email}`} className="hover:underline">{customer.email}</a> : '—'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Mobile Number</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.mobile ? <a href={`tel:${customer.mobile}`} className="hover:underline">{customer.mobile}</a> : '—'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3 sm:col-span-2 xl:col-span-1"><dt className="text-xs text-content-subtle">Residential Address</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.address || '—'}</dd></div>
                  </dl>
                </section>

                <section className="rounded-2xl border border-border bg-surface p-4">
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-content-subtle">Emergency Contact</h4>
                  <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Contact Name</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.emergency_contact_name || '—'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Contact Phone</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.emergency_contact_mobile ? <a href={`tel:${customer.emergency_contact_mobile}`} className="hover:underline">{customer.emergency_contact_mobile}</a> : '—'}</dd></div>
                  </dl>
                  {!customer?.emergency_contact_name && !customer?.emergency_contact_mobile && <p className="mt-3 text-xs leading-5 text-content-subtle">No emergency contact is on file.</p>}
                </section>

                <section className="rounded-2xl border border-border bg-surface p-4">
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-content-subtle">Account & System Metadata</h4>
                  <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Customer Code</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.customer_code || '—'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Registration Source</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.source || '—'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Account Status</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.is_active === false ? 'Inactive' : 'Active'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Imported Record</dt><dd className="mt-1 text-sm font-semibold text-content">{customer?.is_imported ? 'Yes' : 'No'}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Joined Date</dt><dd className="mt-1 text-sm font-semibold text-content">{formatDate(customer?.created_at)}</dd></div>
                    <div className="rounded-xl bg-surface-muted/40 p-3"><dt className="text-xs text-content-subtle">Last Modified</dt><dd className="mt-1 text-sm font-semibold text-content">{formatDate(customer?.updated_at)}</dd></div>
                  </dl>
                </section>
              </div>
            </div>
          )}

          {/* ── TAB 2: DOCUMENTS TABLE ── */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                  {tabPagination.documents?.total_items ?? tabData.documents?.length ?? 0} Documents Uploaded
                </p>
                <button
                  type="button"
                  onClick={() => setIsDocumentUploadOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-muted shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5" /> Upload document
                </button>
              </div>

              {activeTabLoading ? (
                <CustomerTabSkeleton />
              ) : !tabData.documents || tabData.documents.length === 0 ? (
                <CustomerEmptyState icon={FileText} title={tabError ? 'Unable to load documents' : 'No documents uploaded'} description={tabError || 'Customer identity proofs, tour files, and other important documents will be available here.'} action={tabError ? <button type="button" onClick={() => loadTabData('documents')} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button> : <button type="button" onClick={() => setIsDocumentUploadOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse"><Plus className="h-4 w-4" /> Upload first document</button>} />
              ) : (
                <div className="space-y-3">
                  {tabData.documents.map((doc) => (
                    <DocumentListItem
                      key={doc.id}
                      document={doc}
                      subtitle={doc.description || 'Customer document'}
                      onPreview={setPreviewDoc}
                      details={[
                        { label: 'Uploaded by', value: doc.uploader_name || doc.customer_name || 'Customer' },
                        { label: 'Type', value: (doc.document_type || 'ID_PROOF').replaceAll('_', ' '), badge: true },
                        { label: 'Uploaded date', value: formatDate(doc.uploaded_at || doc.created_at) },
                      ]}
                      actions={[
                        {
                          label: 'Preview Document',
                          icon: <Eye className="h-4 w-4 text-primary" />,
                          onClick: () => setPreviewDoc(doc),
                        },
                        {
                          label: 'Download Document',
                          icon: <Download className="h-4 w-4 text-info" />,
                          onClick: () => handleDocumentDownload(doc),
                        },
                      ]}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: ENQUIRIES TABLE ── */}
          {activeTab === 'enquiries' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                  {tabData.enquiries?.length || 0} Enquiries Recorded
                </p>
              </div>

              {activeTabLoading ? (
                <CustomerTabSkeleton />
              ) : !tabData.enquiries || tabData.enquiries.length === 0 ? (
                <CustomerEmptyState icon={HelpCircle} title={tabError ? 'Unable to load enquiries' : 'No enquiries recorded'} description={tabError || 'Customer requests, travel interests, and enquiry status updates will show up here.'} action={tabError && <button type="button" onClick={() => loadTabData('enquiries')} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button>} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
                    <thead className="bg-surface-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold text-content-muted">Enquiry Code</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Subject / Type</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Channel</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Travel Date</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Created</th>
                        <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tabData.enquiries.map((enq) => (
                        <tr
                          key={enq.id || enq.enquiry_code}
                          onClick={() => setSelectedEnquiry(enq)}
                          className="cursor-pointer transition-colors hover:bg-primary-soft/50"
                        >
                          <td className="px-4 py-3.5 font-mono text-xs font-semibold text-primary">
                            {enq.enquiry_code || '—'}
                          </td>

                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-content truncate max-w-xs">
                              {enq.subject || enq.destination || 'General Enquiry'}
                            </p>
                            <p className="text-xs text-content-subtle capitalize">{enq.enquiry_type?.replace(/_/g, ' ') || 'Fixed Tour'}</p>
                          </td>

                          <td className="px-4 py-3.5 text-xs font-medium text-content-muted">
                            {enq.channel || 'WEBSITE'}
                          </td>

                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${ statusColors[enq.status] || statusColors.NEW }`}
                            >
                              {enq.status || 'NEW'}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 text-xs text-content-subtle">
                            {enq.travel_date ? formatShortDate(enq.travel_date) : 'Flexible'}
                          </td>

                          <td className="px-4 py-3.5 text-xs text-content-subtle">
                            {formatDate(enq.created_at)}
                          </td>

                          <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end">
                              <ActionMenu
                                menuId={`enq-${enq.id || enq.enquiry_code}`}
                                actions={[
                                  {
                                    label: 'View Details',
                                    icon: <Eye className="h-4 w-4 text-primary" />,
                                    onClick: () => setSelectedEnquiry(enq),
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
              )}
            </div>
          )}

          {/* ── TAB 4: TRIPS & TOURS TABLE ── */}
          {activeTab === 'tours' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                  {tabData.tours?.length || 0} Trips & Tours
                </p>
              </div>

              {activeTabLoading ? (
                <CustomerTabSkeleton />
              ) : !tabData.tours || tabData.tours.length === 0 ? (
                <CustomerEmptyState icon={Plane} title={tabError ? 'Unable to load trips' : 'No trips booked yet'} description={tabError || 'Booked tours, departure dates, passenger counts, and booking status will be organized here.'} action={tabError && <button type="button" onClick={() => loadTabData('tours')} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button>} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
                    <thead className="bg-surface-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold text-content-muted">Tour Package</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Variant</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Departure Date</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Travelers</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Amount</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                        <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tabData.tours.map((trip, idx) => (
                        <tr
                          key={trip.id || idx}
                          onClick={() => setSelectedTrip(trip)}
                          className="cursor-pointer transition-colors hover:bg-primary-soft/50"
                        >
                          <td className="px-4 py-3.5 font-semibold text-content">
                            {trip.title || trip.package_name || 'Tour Package'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-content-muted">
                            {trip.variant_name || 'Standard Package'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-content-subtle">
                            {formatShortDate(trip.departure_date)}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-content-muted">
                            {trip.travelers_count || trip.pax_no || 1} Pax
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-content">
                            {trip.amount ? `₹${trip.amount}` : '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${ statusColors[trip.status] || statusColors.CONFIRMED }`}
                            >
                              {trip.status || 'CONFIRMED'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end">
                              <ActionMenu
                                menuId={`trip-${trip.id || idx}`}
                                actions={[
                                  {
                                    label: 'View Trip Details',
                                    icon: <Eye className="h-4 w-4 text-primary" />,
                                    onClick: () => setSelectedTrip(trip),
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
              )}
            </div>
          )}

          {/* ── TAB 5: REVIEWS TABLE ── */}
          {activeTab === 'reviews' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                  {tabData.reviews?.length || 0} Customer Reviews
                </p>
              </div>

              {activeTabLoading ? (
                <CustomerTabSkeleton />
              ) : !tabData.reviews || tabData.reviews.length === 0 ? (
                <CustomerEmptyState icon={Star} title={tabError ? 'Unable to load reviews' : 'No customer reviews'} description={tabError || 'Reviews and ratings this customer submits will appear here with their package and publication status.'} action={tabError && <button type="button" onClick={() => loadTabData('reviews')} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button>} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <ManagementTable><table className="w-full table-fixed divide-y divide-border text-left text-sm">
                    <thead className="bg-surface-muted">
                      <tr>
                        <th className="w-[18%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Reviewer</th>
                        <th className="w-[12%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Rating</th>
                        <th className="w-[15%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Package</th>
                        <th className="w-[13%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Review</th>
                        <th className="w-[12%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Gallery</th>
                        <th className="w-[12%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Status</th>
                        <th className="w-[8%] break-words px-1 py-3 font-semibold text-content-muted sm:px-2 lg:px-4">Date</th>
                        <th className="w-[10%] break-words px-1 py-3 text-right font-semibold text-content-muted sm:px-2 lg:px-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tabData.reviews.map((rev, idx) => (
                        <tr
                          key={rev.id || idx}
                          onClick={() => setSelectedReview(rev)}
                          className="cursor-pointer transition-colors hover:bg-primary-soft/50"
                        >
                          <td className="min-w-0 px-1 py-3.5 sm:px-2 lg:px-4">
                            <div className="flex items-center gap-3">
                              {rev.customer_profile_picture ? (
                                <img src={rev.customer_profile_picture} alt={rev.name || 'Reviewer'} className="h-9 w-9 shrink-0 rounded-full object-cover" />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                                  {(rev.name || 'C').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="max-w-40 truncate font-semibold text-content">{rev.name || 'Anonymous'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-1 py-3.5 sm:px-2 lg:px-4">
                            <div className="flex flex-wrap items-center gap-1 text-warning" title={`${rev.rating || 0} out of 5`}>
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-3.5 w-3.5 ${i < (rev.rating || 5) ? 'fill-current' : 'opacity-30'}`}
                                />
                              ))}
                            </div>
                          </td>
                          <td className="break-words px-1 py-3.5 text-xs text-content-muted sm:px-2 lg:px-4">
                            {rev.package_name || rev.package_title || '—'}
                          </td>
                          <td className="px-1 py-3.5 text-xs text-content-muted sm:px-2 lg:px-4">
                            <p className="line-clamp-2 break-words">{rev.review || 'No written text'}</p>
                          </td>
                          <td className="min-w-0 px-1 py-3.5 text-xs text-content-muted sm:px-2 lg:px-4">
                            {Array.isArray(rev.review_gallery) && rev.review_gallery.length > 0 ? (
                              <div className="flex min-w-0 flex-wrap items-center gap-1">
                                {rev.review_gallery.slice(0, 1).map((media, mediaIndex) => {
                                  const url = typeof media === 'string' ? media : media?.url;
                                  const isVideo = media?.type === 'video' || /\.(mp4|mov|webm|ogg)(\?|$)/i.test(url || '');
                                  return url ? (
                                    isVideo ? (
                                      <video key={media.id || url} src={url} aria-label={media?.alt || undefined} className="h-9 w-12 rounded object-cover" />
                                    ) : (
                                      <img key={media.id || url} src={url} alt={media?.alt || `Review media ${mediaIndex + 1}`} className="h-9 w-12 rounded object-cover" />
                                    )
                                  ) : null;
                                })}
                                <span>{rev.review_gallery.length} {rev.review_gallery.length === 1 ? 'file' : 'files'}</span>
                              </div>
                            ) : 'None'}
                          </td>
                          <td className="px-1 py-3.5 sm:px-2 lg:px-4">
                            <div className="flex flex-col items-start gap-1">
                              <span title={rev.is_verified ? 'Verified' : 'Unverified'} className={`max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ${rev.is_verified ? 'bg-success-soft text-success' : 'bg-surface-muted text-content-subtle'}`}>
                                {rev.is_verified ? 'Verified' : 'Unverified'}
                              </span>
                              <span title={rev.is_published ? 'Published' : 'Unpublished'} className={`max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ${rev.is_published ? 'bg-info-soft text-info' : 'bg-surface-muted text-content-subtle'}`}>
                                {rev.is_published ? 'Published' : 'Unpublished'}
                              </span>
                            </div>
                          </td>
                          <td className="break-words px-1 py-3.5 text-xs text-content-subtle sm:px-2 lg:px-4">
                            {formatShortDate(rev.created_at)}
                          </td>
                          <td className="px-1 py-3.5 text-right sm:px-2 lg:px-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end">
                              <ActionMenu
                                menuId={`rev-${rev.id || idx}`}
                                actions={[
                                  {
                                    label: 'View Review',
                                    icon: <Eye className="h-4 w-4 text-primary" />,
                                    onClick: () => setSelectedReview(rev),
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
              )}
            </div>
          )}

          {/* ── TAB 6: REFERRALS TABLE ── */}
          {activeTab === 'referrals' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-content-subtle">
                  {tabData.referrals?.length || 0} Referrals
                </p>
              </div>

              {activeTabLoading ? (
                <CustomerTabSkeleton />
              ) : !tabData.referrals || tabData.referrals.length === 0 ? (
                <CustomerEmptyState icon={Share2} title={tabError ? 'Unable to load referrals' : 'No referrals yet'} description={tabError || 'People referred by this customer, their conversion status, and reward points will be tracked here.'} action={tabError && <button type="button" onClick={() => loadTabData('referrals')} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button>} />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <ManagementTable><table className="min-w-full divide-y divide-border text-left text-sm">
                    <thead className="bg-surface-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold text-content-muted">Referred Contact</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Status</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Reward Points</th>
                        <th className="px-4 py-3 font-semibold text-content-muted">Date</th>
                        <th className="px-4 py-3 text-right font-semibold text-content-muted">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tabData.referrals.map((ref, idx) => (
                        <tr
                          key={ref.id || idx}
                          onClick={() => setSelectedReferral(ref)}
                          className="cursor-pointer transition-colors hover:bg-primary-soft/50"
                        >
                          <td className="px-4 py-3.5 font-medium text-content">
                            {ref.referred_name || ref.contact || 'Referee'}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex rounded-full bg-success-soft px-3 py-0.5 text-xs font-semibold text-success">
                              {ref.status || 'CONVERTED'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-primary">
                            {ref.reward_points || 0} pts
                          </td>
                          <td className="px-4 py-3.5 text-xs text-content-subtle">
                            {formatShortDate(ref.created_at)}
                          </td>
                          <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end">
                              <ActionMenu
                                menuId={`ref-${ref.id || idx}`}
                                actions={[
                                  {
                                    label: 'View Referral Details',
                                    icon: <Eye className="h-4 w-4 text-primary" />,
                                    onClick: () => setSelectedReferral(ref),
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
              )}
            </div>
          )}

          {['wishlist', 'invoices', 'ledger'].includes(activeTab) && (
            <div className="space-y-4">
              {activeTabLoading ? (
                <CustomerTabSkeleton />
              ) : !tabData[activeTab]?.length ? (
                <CustomerEmptyState
                  icon={activeTab === 'wishlist' ? Heart : activeTab === 'invoices' ? Receipt : BookOpen}
                  title={tabError ? `Unable to load ${activeTabConfig.label.toLowerCase()}` : `No ${activeTabConfig.label.toLowerCase()} records`}
                  description={tabError || `Customer ${activeTabConfig.label.toLowerCase()} and related activity will be shown here when available.`}
                  action={tabError && <button type="button" onClick={() => loadTabData(activeTab)} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Try again</button>}
                />
              ) : activeTab === 'wishlist' ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {tabData.wishlist.map((item, index) => (
                    <article
                      key={item.wishlist_id || item.id || item.package_id || index}
                      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex items-start gap-4 bg-gradient-to-br from-danger-soft via-white to-primary-soft p-4 from-danger/20 via-surface to-primary/20">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-danger shadow-sm">
                          <Heart className="h-5 w-5 fill-current" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.tour_code && <span className="text-[11px] font-bold uppercase tracking-wider text-primary">{item.tour_code}</span>}
                            {item.is_featured && <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning">Featured</span>}
                          </div>
                          <h3 className="mt-1 text-base font-bold text-content">{item.title || 'Saved tour'}</h3>
                          <p className="mt-1 text-xs font-medium text-content-subtle">
                            {[item.destination, item.type?.replace(/_/g, ' ')].filter(Boolean).join(' · ') || 'Tour package'}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-3 p-4">
                        <p className="line-clamp-3 text-sm leading-6 text-content-muted">
                          {item.description || 'This tour is saved in the customer wishlist.'}
                        </p>
                        <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                          <span className="text-content-subtle">Added to wishlist</span>
                          <span className="font-medium text-content-muted">{formatShortDate(item.wishlisted_at)}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : activeTab === 'invoices' ? (
                <div className="space-y-3">
                  {tabData.invoices.map((invoice, index) => {
                    const breakdown = parseCostBreakdown(invoice.cost_breakdown);
                    const currency = invoice.currency || breakdown.currency || 'INR';
                    const status = invoice.status || 'Invoice';
                    const amountRows = [
                      { label: 'Subtotal', value: breakdown.subtotal },
                      { label: 'Discount', value: breakdown.discount_amount },
                      { label: 'Tax', value: breakdown.tax_amount },
                      { label: 'Total', value: breakdown.total_amount, strong: true },
                      { label: 'Paid', value: breakdown.paid_amount },
                      { label: 'Balance due', value: breakdown.due_amount, due: Number(breakdown.due_amount) > 0 },
                    ].filter((item) => item.value !== undefined && item.value !== null && item.value !== '');
                    const lineItems = Array.isArray(breakdown.items) ? breakdown.items : [];

                    return (
                      <article key={invoice.id || invoice.booking_id || invoice.invoice_id || index} className="overflow-hidden rounded-xl border border-border bg-surface">
                        <div className="flex flex-col justify-between gap-3 border-b border-border bg-surface-muted/70 px-4 py-3 sm:flex-row sm:items-center">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold uppercase tracking-wide text-primary">{invoice.booking_code || invoice.invoice_number || 'Booking invoice'}</p>
                            <h3 className="mt-1 truncate text-sm font-bold text-content">{invoice.tour_name || invoice.package_name || 'Travel booking'}</h3>
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-content-subtle">
                              {invoice.passenger_count != null && <span>{invoice.passenger_count} passengers</span>}
                            </div>
                          </div>
                          <span className={`inline-flex w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getInvoiceStatusClass(status)}`}>{status.replace(/_/g, ' ')}</span>
                        </div>

                        <div className="space-y-4 p-4">
                          {lineItems.length > 0 && (
                            <div className="divide-y divide-border rounded-lg border border-border px-3">
                              {lineItems.map((item, itemIndex) => (
                                <div key={item.id || itemIndex} className="flex items-center justify-between gap-3 py-2 text-sm">
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-content">{item.name || item.description || item.title || `Charge ${itemIndex + 1}`}</p>
                                    {item.quantity != null && <p className="text-xs text-content-subtle">Qty {item.quantity}</p>}
                                  </div>
                                  {(item.amount != null || item.total_price != null || item.price != null) && <span className="shrink-0 font-semibold text-content">{formatCurrencyAmount(item.amount ?? item.total_price ?? item.price, currency)}</span>}
                                </div>
                              ))}
                            </div>
                          )}

                          {amountRows.length > 0 ? (
                            <dl className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                              {amountRows.map((item) => (
                                <div key={item.label} className={`min-w-0 rounded-lg px-3 py-2 ${item.strong ? 'bg-primary-soft' : item.due ? 'bg-warning-soft' : 'bg-surface-muted'}`}>
                                  <dt className="truncate text-xs text-content-subtle">{item.label}</dt>
                                  <dd className={`mt-1 break-words text-sm font-semibold ${item.due ? 'text-warning' : 'text-content'}`}>{formatCurrencyAmount(item.value, currency)}</dd>
                                </div>
                              ))}
                            </dl>
                          ) : (
                            <p className="text-sm text-content-subtle">No price breakdown available.</p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {tabData[activeTab].map((record, index) => {
                    const fields = Object.entries(record || {});
                    return (
                      <dl key={record?.id || record?.invoice_id || record?.entry_id || index} className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
                        {fields.length ? fields.map(([key, value]) => (
                          <div key={key} className="min-w-0 rounded-xl bg-surface-muted/40 p-3">
                            <dt className="text-xs capitalize text-content-subtle">{key.replace(/_/g, ' ')}</dt>
                            <dd className="mt-1 break-words text-sm font-medium text-content">{formatTabValue(value)}</dd>
                          </div>
                        )) : (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <dt className="text-xs text-content-subtle">Record</dt>
                            <dd className="mt-1 break-all font-mono text-xs text-content-muted">{JSON.stringify(record)}</dd>
                          </div>
                        )}
                      </dl>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab !== 'details' && TABS.find((tab) => tab.key === activeTab)?.tabParam && (
            <Pagination
              currentPage={tabPagination[activeTab]?.page || tabPage}
              totalItems={tabPagination[activeTab]?.total_items ?? tabData[activeTab]?.length ?? 0}
              itemsPerPage={tabPagination[activeTab]?.page_size || tabPageSize}
              onPageChange={setTabPage}
              onLimitChange={(size) => {
                setTabPageSize(size);
                setTabPage(1);
              }}
              availableLimits={[10, 20, 50, 100]}
              className="mt-5"
            />
          )}
        </div>
      </div>

      <Modal
        isOpen={isDocumentUploadOpen}
        onClose={closeDocumentUpload}
        title="Upload customer document"
        icon={FileText}
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={closeDocumentUpload} className="rounded-xl border border-border-strong px-4 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted">
              Cancel
            </button>
            <button type="submit" form="customer-document-form" disabled={documentUploadSaving} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-inverse hover:bg-primary-hover disabled:opacity-60">
              {documentUploadSaving ? 'Uploading...' : 'Upload document'}
            </button>
          </div>
        )}
      >
        <form id="customer-document-form" onSubmit={handleDocumentUpload} className="space-y-4 p-1">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Document type</label>
            <SelectField
              options={['ID_PROOF', 'ADDRESS_PROOF', 'TOUR_DOCUMENT', 'OTHER'].map((type) => ({ value: type, label: type }))}
              value={{ value: documentUploadForm.document_type, label: documentUploadForm.document_type }}
              onChange={(selected) => setDocumentUploadForm((current) => ({ ...current, document_type: selected?.value || 'ID_PROOF' }))}
              isSearchable={false}
              placeholder="Select document type"
              menuPlacement="auto"
              classNamePrefix="react-select"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Title</label>
            <input
              value={documentUploadForm.title}
              onChange={(event) => setDocumentUploadForm((current) => ({ ...current, title: event.target.value }))}
              className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary"
              placeholder="Enter title"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-content-muted">Description</label>
            <textarea
              value={documentUploadForm.description}
              onChange={(event) => setDocumentUploadForm((current) => ({ ...current, description: event.target.value }))}
              rows={3}
              className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary"
              placeholder="Optional description"
            />
          </div>
          <DragDropUpload
            label="Document file"
            value={documentUploadForm.file}
            onChange={(url, _uploadResult, file) => setDocumentUploadForm((current) => ({
              ...current,
              file: url,
              file_name: file?.name || '',
            }))}
            accept="application/pdf,image/*"
            helperText="PDF, JPG, PNG, TIFF"
          />
        </form>
      </Modal>

      {/* ── Document Preview Modal (MediaViewerModal) ── */}
      <MediaViewerModal isOpen={!!previewDoc} onClose={() => setPreviewDoc(null)}>
        {previewDoc && <PrivateDocumentPreview document={previewDoc} />}
      </MediaViewerModal>

      {/* ── Enquiry Details Modal ── */}
      <Modal
        isOpen={!!selectedEnquiry}
        onClose={() => setSelectedEnquiry(null)}
        title="Enquiry Details"
        icon={HelpCircle}
        size="lg"
        footer={(
          <div className="flex w-full items-center justify-end">
            <button
              type="button"
              onClick={() => setSelectedEnquiry(null)}
              className="rounded-2xl border border-border-strong bg-surface px-5 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Close
            </button>
          </div>
        )}
      >
        {selectedEnquiry && (
          <div className="space-y-5 p-1">
            {/* Header Badge Row */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
              <div>
                <span className="font-mono text-xs font-bold text-primary">
                  {selectedEnquiry.enquiry_code || 'Enquiry'}
                </span>
                <h3 className="mt-0.5 text-base font-bold text-content">
                  {selectedEnquiry.subject || 'Travel Enquiry'}
                </h3>
              </div>
              <span
                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${ statusColors[selectedEnquiry.status] || statusColors.NEW }`}
              >
                {selectedEnquiry.status || 'NEW'}
              </span>
            </div>

            {/* Message Content */}
            {selectedEnquiry.message && (
              <div className="rounded-xl bg-surface-muted p-4 border border-border">
                <p className="text-xs font-semibold text-content-subtle mb-1">Message / Notes</p>
                <p className="text-sm text-content whitespace-pre-wrap">{selectedEnquiry.message}</p>
              </div>
            )}

            {/* Structured Fields */}
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-content-subtle">Enquirer Name</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.enquirer_name || customer?.name || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Enquirer Phone</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.enquirer_phone || customer?.mobile || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Enquiry Type</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content capitalize">{selectedEnquiry.enquiry_type?.replace(/_/g, ' ') || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Channel</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.channel || 'WEBSITE'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Destination</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.destination_name || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Travel Date</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.travel_date ? formatShortDate(selectedEnquiry.travel_date) : 'Flexible'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Duration</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">
                  {selectedEnquiry.travel_duration_day ? `${selectedEnquiry.travel_duration_day} Days / ${selectedEnquiry.travel_duration_night || 0} Nights` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Pax Count</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">
                  {Number(selectedEnquiry.adult_count || 0) +
                    Number(selectedEnquiry.child_count || 0) +
                    Number(selectedEnquiry.senior_count || 0) || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Rooms Required</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.room_count || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Hotel Category</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.hotel_category || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Room Type</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.room_type || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Vehicle Type</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.vehicle_type || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Vehicle Count</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.vehicle_count || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Meal Plan</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.meal_plan || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Special Requirements</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedEnquiry.special_requirements || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Submitted At</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{formatDate(selectedEnquiry.created_at)}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* ── Trip Details Modal ── */}
      <Modal
        isOpen={!!selectedTrip}
        onClose={() => setSelectedTrip(null)}
        title="Trip / Tour Details"
        icon={Plane}
        size="md"
        footer={(
          <div className="flex w-full items-center justify-end">
            <button
              type="button"
              onClick={() => setSelectedTrip(null)}
              className="rounded-2xl border border-border-strong bg-surface px-5 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Close
            </button>
          </div>
        )}
      >
        {selectedTrip && (
          <div className="space-y-4 p-1">
            <div className="pb-3 border-b border-border">
              <h3 className="text-lg font-bold text-content">
                {selectedTrip.title || selectedTrip.package_name || 'Tour Package'}
              </h3>
              <p className="text-xs text-content-subtle">{selectedTrip.variant_name || 'Standard Variant'}</p>
            </div>
            <dl className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-content-subtle">Departure Date</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{formatShortDate(selectedTrip.departure_date)}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Travelers</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedTrip.travelers_count || 1} Pax</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Booking Amount</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedTrip.amount ? `₹${selectedTrip.amount}` : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Status</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedTrip.status || 'CONFIRMED'}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* ── Review Details Modal ── */}
      <Modal
        isOpen={!!selectedReview}
        onClose={() => setSelectedReview(null)}
        title="Customer Review"
        icon={Star}
        size="md"
        footer={(
          <div className="flex w-full items-center justify-end">
            <button
              type="button"
              onClick={() => setSelectedReview(null)}
              className="rounded-2xl border border-border-strong bg-surface px-5 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Close
            </button>
          </div>
        )}
      >
        {selectedReview && (
          <div className="space-y-4 p-1">
            <div className="flex items-center gap-3">
              {selectedReview.customer_profile_picture ? (
                <img src={selectedReview.customer_profile_picture} alt={selectedReview.name || 'Reviewer'} className="h-12 w-12 rounded-full object-cover" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft font-bold text-primary">
                  {(selectedReview.name || 'C').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-content">{selectedReview.name || 'Anonymous'}</p>
              </div>
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-1 text-warning">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${i < (selectedReview.rating || 5) ? 'fill-current' : 'opacity-30'}`}
                  />
                ))}
              </div>
              <span className="text-xs text-content-subtle">{formatShortDate(selectedReview.created_at)}</span>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-content-subtle">Package: <span className="font-mono">{selectedReview.package_name || selectedReview.package_title || '—'}</span></p>
              <p className="text-xs text-content-subtle">Status: {selectedReview.is_verified ? 'Verified' : 'Unverified'} · {selectedReview.is_published ? 'Published' : 'Unpublished'}</p>
            </div>
            <div className="rounded-xl bg-surface-muted p-4">
              <p className="text-xs text-content-subtle mb-1">Review</p>
              <p className="text-sm text-content whitespace-pre-wrap">{selectedReview.review || 'No written review'}</p>
            </div>
            {Array.isArray(selectedReview.review_gallery) && selectedReview.review_gallery.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-content-subtle">Review gallery</p>
                <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2 sm:grid-cols-3">
                  {selectedReview.review_gallery.map((media, index) => {
                    const url = typeof media === 'string' ? media : media?.url;
                    if (!url) return null;
                    const isVideo = media?.type === 'video' || /\.(mp4|mov|webm|ogg)(\?|$)/i.test(url);
                    return isVideo ? (
                      <video key={media.id || url} src={url} aria-label={media?.alt || undefined} controls className="aspect-square w-full rounded-lg bg-canvas object-contain" />
                    ) : (
                      <img key={media.id || url} src={url} alt={media?.alt || `Review gallery item ${index + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ── Referral Details Modal ── */}
      <Modal
        isOpen={!!selectedReferral}
        onClose={() => setSelectedReferral(null)}
        title="Referral Details"
        icon={Share2}
        size="md"
        footer={(
          <div className="flex w-full items-center justify-end">
            <button
              type="button"
              onClick={() => setSelectedReferral(null)}
              className="rounded-2xl border border-border-strong bg-surface px-5 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Close
            </button>
          </div>
        )}
      >
        {selectedReferral && (
          <div className="space-y-4 p-1">
            <dl className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-content-subtle">Referee Contact</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{selectedReferral.referred_name || selectedReferral.contact || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Status</dt>
                <dd className="mt-0.5 text-sm font-semibold text-success">{selectedReferral.status || 'CONVERTED'}</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Reward Points</dt>
                <dd className="mt-0.5 text-sm font-semibold text-primary">{selectedReferral.reward_points || 0} pts</dd>
              </div>
              <div>
                <dt className="text-xs text-content-subtle">Referral Date</dt>
                <dd className="mt-0.5 text-sm font-semibold text-content">{formatShortDate(selectedReferral.created_at)}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* ── Edit Customer Modal ── */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Customer Profile"
        icon={User}
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsEditOpen(false)}
              className="rounded-2xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="customer-edit-form"
              disabled={saving}
              className="rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        )}
      >
        <form id="customer-edit-form" onSubmit={handleEditSubmit} className="space-y-5 p-1">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">
                Full name <span className="text-danger">*</span>
              </label>
              <input
                value={editForm.name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Enter full name"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Source</label>
              <SelectField
                options={sourceOptions}
                value={sourceOptions.find((o) => o.value === editForm.source) || null}
                onChange={(selected) => setEditForm((prev) => ({ ...prev, source: selected?.value || 'WEBSITE' }))}
                isSearchable={false}
                placeholder="Select source"
                menuPlacement="auto"
              />
            </div>

            <div>
              <label htmlFor="customer-details-mobile" className="mb-1.5 block text-sm font-medium text-content-muted">Mobile</label>
              <PhoneInput
                id="customer-details-mobile"
                label="Mobile"
                value={editForm.mobile}
                onChange={(value) => setEditForm((prev) => ({ ...prev, mobile: value }))}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="customer@email.com"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Address</label>
              <input
                value={editForm.address}
                onChange={(e) => setEditForm((prev) => ({ ...prev, address: e.target.value }))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Street, City, State"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-content-muted">Emergency contact name</label>
              <input
                value={editForm.emergency_contact_name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, emergency_contact_name: e.target.value }))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder="Contact person name"
              />
            </div>

            <div>
              <label htmlFor="customer-details-emergency-mobile" className="mb-1.5 block text-sm font-medium text-content-muted">Emergency contact mobile</label>
              <PhoneInput
                id="customer-details-emergency-mobile"
                label="Emergency contact mobile"
                value={editForm.emergency_contact_mobile}
                onChange={(value) => setEditForm((prev) => ({ ...prev, emergency_contact_mobile: value }))}
              />
            </div>

            <div className="flex items-center gap-6 md:col-span-2">
              <label className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted px-3 py-3 text-sm text-content-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.is_active}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                  className="border h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
                />
                <UserCheck className="h-4 w-4" />
                Active account
              </label>
            </div>

            <div className="md:col-span-2">
              <DragDropUpload
                label="Profile picture"
                value={editForm.profile_pic}
                onChange={(url) => setEditForm((prev) => ({ ...prev, profile_pic: url }))}
                helperText="Recommended: square image, JPG or PNG"
                accept="image/*"
              />
            </div>
          </div>
        </form>
      </Modal>
      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleting && setIsDeleteModalOpen(false)}
        onConfirm={confirmDeleteCustomer}
        confirming={deleting}
        itemLabel={customer?.name || customer?.customer_name || 'this customer'}
        title="Delete customer"
        message="This customer and their associated records will be permanently removed."
      />
    </div>
  );
};

export default CustomerDetails;
