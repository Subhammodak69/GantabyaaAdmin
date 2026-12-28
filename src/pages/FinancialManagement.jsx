import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChartNoAxesCombined, Download, FileText, Filter, Landmark, Layers, Pencil, Plus, RefreshCw, Search, Trash2, Wallet, X } from 'lucide-react';
import ActionMenu from '../component/common/ActionMenu';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import CustomDatePicker from '../component/common/CustomDatePicker';
import ManagementTable from '../component/common/ManagementTable';
import Modal from '../component/common/Modal';
import NumericInput from '../component/common/NumericInput';
import Pagination from '../component/common/PaginationComponent';
import SelectField from '../component/common/SelectField';
import { apiCall, handleApiError } from '../utils/apiCall';
import { downloadPdfResponse } from '../utils/downloadPdf';
import { useAuth } from '../context/AuthContext';

const inputClass = 'w-full h-11 rounded-xl border border-border bg-surface px-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
const today = new Date().toISOString().slice(0, 10);
const getCurrentMonthRange = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const start_date = `${year}-${month}-01`;
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
  const end_date = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
  return { start_date, end_date };
};
const emptyFilters = { transaction_type: '', category: '', status: '', approval_status: '', booking_id: '', customer_id: '', vendor_id: '', start_date: '', end_date: '', search: '', payment_method: '' };
const emptyTransaction = { transaction_type: 'INCOME', category: 'BOOKING_PAYMENT', expense_type: 'OFFICE_EXPENDITURE', amount: '', description: '', transaction_date: today, payment_method: '', booking_id: '', customer_id: '', vendor_id: '', hotel_id: '', vehicle_id: '', status: 'COMPLETED' };
const periodOptions = [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }];
const transactionTypeOptions = [{ value: '', label: 'All types' }, { value: 'INCOME', label: 'Income' }, { value: 'EXPENSE', label: 'Expense' }];
const incomeCategoryOptions = [
  { value: 'BOOKING_PAYMENT', label: 'Booking payment' },
  { value: 'REFERRAL_REWARD', label: 'Referral reward' },
  { value: 'REFERRAL_INCOME', label: 'Referral income' },
  { value: 'WALLET_CREDIT', label: 'Wallet credit' },
];
const expenseTypeOptions = [
  { value: 'VENDOR_PAYMENT', label: 'Vendor payment' },
  { value: 'HOTEL', label: 'Hotel expense' },
  { value: 'VEHICLE', label: 'Vehicle expense' },
  { value: 'OFFICE_EXPENDITURE', label: 'Office expenditure' },
  { value: 'OTHER', label: 'Other expense' },
];

const paymentMethodOptions = [
  { value: 'WALLET', label: 'Wallet' },
  { value: 'RAZORPAY', label: 'Razorpay' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'NET_BANKING', label: 'Net Banking' },
  { value: 'CARD', label: 'Card' },
  { value: 'OFFLINE', label: 'Offline' },
  { value: 'OTHER', label: 'Other' },
];

const paymentMethodFilterOptions = [
  { value: '', label: 'All payment methods' },
  ...paymentMethodOptions,
];

const transactionEditStatusOptions = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REVERSED', label: 'Reversed' },
];

const transactionStatusOptions = [
  { value: '', label: 'All statuses' },
  ...transactionEditStatusOptions,
];
const approvalFilterOptions = [
  { value: '', label: 'All approval states' },
  { value: 'PENDING', label: 'Pending admin approval' },
  { value: 'APPROVED', label: 'Approved' },
];

const views = [
  { id: 'transactions', label: 'Transactions', icon: Wallet },
  { id: 'outstanding', label: 'Outstanding', icon: Layers },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'statistics', label: 'Statistics', icon: ChartNoAxesCombined },
];

const prettyLabel = value => String(value).replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const formatAmount = (value, currency = 'INR') => {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: /^[A-Za-z]{3}$/.test(currency || '') ? currency.toUpperCase() : 'INR', maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
};
const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
};
const getRows = payload => {
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};
const statusClass = status => {
  const value = String(status || '').toUpperCase();
  if (['COMPLETED', 'PAID', 'SUCCESS', 'SETTLED', 'CONFIRMED'].includes(value)) return 'bg-success-soft text-success';
  if (['FAILED', 'CANCELLED', 'REJECTED'].includes(value)) return 'bg-danger-soft text-danger';
  if (['PENDING', 'PROCESSING', 'PARTIALLY_PAID'].includes(value)) return 'bg-warning-soft text-warning';
  if (['REVERSED', 'REFUNDED'].includes(value)) return 'bg-primary-soft text-primary';
  return 'bg-surface-muted text-content-muted';
};

const FinancialManagement = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [activeView, setActiveView] = useState('transactions');
  const [transactions, setTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [outstandingBookings, setOutstandingBookings] = useState([]);
  const [loadingOutstanding, setLoadingOutstanding] = useState(false);
  const [outstandingFilters, setOutstandingFilters] = useState({ search: '', status: '', min_due: '', max_due: '' });
  const [outstandingPage, setOutstandingPage] = useState(1);
  const [outstandingPageSize, setOutstandingPageSize] = useState(20);
  const [outstandingTotalItems, setOutstandingTotalItems] = useState(0);
  const [filters, setFilters] = useState(emptyFilters);
  const [filterDraft, setFilterDraft] = useState(emptyFilters);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [transactionModalType, setTransactionModalType] = useState(null);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [transactionForm, setTransactionForm] = useState(emptyTransaction);
  const [savingTransaction, setSavingTransaction] = useState(false);
  const [bookingOptions, setBookingOptions] = useState([]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [vendorOptions, setVendorOptions] = useState([]);
  const [hotelOptions, setHotelOptions] = useState([]);
  const [vehicleOptions, setVehicleOptions] = useState([]);
  const [loadingReferences, setLoadingReferences] = useState(false);
  const [referencesLoaded, setReferencesLoaded] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [approvingTransactionId, setApprovingTransactionId] = useState(null);
  const [expandedApprovalId, setExpandedApprovalId] = useState(null);
  const approvalDetailsRef = useRef(null);
  const [downloadingVoucherId, setDownloadingVoucherId] = useState(null);

  const [period, setPeriod] = useState('monthly');
  const [reportType, setReportType] = useState('income');
  const [dateRange, setDateRange] = useState(getCurrentMonthRange);
  const [statistics, setStatistics] = useState(null);
  const [loadingStatistics, setLoadingStatistics] = useState(false);
  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [reportSearchTerm, setReportSearchTerm] = useState('');

  useEffect(() => {
    if (!expandedApprovalId) return undefined;

    const dismissApprovalTooltip = event => {
      if (!approvalDetailsRef.current?.contains(event.target)) {
        setExpandedApprovalId(null);
      }
    };
    const handleApprovalTooltipKeyDown = event => {
      if (event.key === 'Escape') setExpandedApprovalId(null);
    };

    document.addEventListener('pointerdown', dismissApprovalTooltip);
    document.addEventListener('keydown', handleApprovalTooltipKeyDown);
    return () => {
      document.removeEventListener('pointerdown', dismissApprovalTooltip);
      document.removeEventListener('keydown', handleApprovalTooltipKeyDown);
    };
  }, [expandedApprovalId]);

  const loadTransactions = useCallback(async (page = currentPage, limit = pageSize) => {
    setLoadingTransactions(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: String(limit) });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const response = await apiCall(`/api/v1/admin/financial/transactions?${params}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to load financial transactions');
      const items = getRows(payload);
      setTransactions(items);
      setTotalItems(Number(payload?.pagination?.total_items ?? payload?.data?.pagination?.total_items ?? items.length));
    } catch (error) {
      handleApiError(error, 'Unable to load financial transactions');
    } finally {
      setLoadingTransactions(false);
    }
  }, [currentPage, pageSize, filters]);

  const loadOutstandingBookings = useCallback(async (page = outstandingPage, limit = outstandingPageSize) => {
    setLoadingOutstanding(true);
    try {
      const params = new URLSearchParams({ page: String(page), page_size: String(limit) });
      Object.entries(outstandingFilters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const response = await apiCall(`/api/v1/admin/financial/outstanding-bookings?${params}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to load outstanding bookings');
      const items = getRows(payload);
      setOutstandingBookings(items);
      setOutstandingTotalItems(Number(payload?.pagination?.total_items ?? items.length));
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoadingOutstanding(false);
    }
  }, [outstandingFilters, outstandingPage, outstandingPageSize]);

  useEffect(() => {
    loadTransactions(currentPage, pageSize);
  }, [loadTransactions, currentPage, pageSize]);

  useEffect(() => {
    if (activeView === 'outstanding') loadOutstandingBookings(outstandingPage, outstandingPageSize);
  }, [activeView, loadOutstandingBookings, outstandingPage, outstandingPageSize]);

  const loadStatistics = useCallback(async () => {
    setLoadingStatistics(true);
    try {
      const params = new URLSearchParams({ period });
      if (dateRange.start_date) params.set('start_date', dateRange.start_date);
      if (dateRange.end_date) params.set('end_date', dateRange.end_date);
      const response = await apiCall(`/api/v1/admin/financial/statistics?${params}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to load financial statistics');
      setStatistics(payload?.data || null);
    } catch (error) {
      handleApiError(error, 'Unable to load financial statistics');
    } finally {
      setLoadingStatistics(false);
    }
  }, [period, dateRange]);

  useEffect(() => {
    if (activeView === 'statistics') loadStatistics();
  }, [activeView, loadStatistics]);

  const loadReferenceOptions = useCallback(async () => {
    if (referencesLoaded || loadingReferences) return;
    setLoadingReferences(true);
    try {
      const endpoints = [
        '/api/v1/admin/bookings?page=1&page_size=100',
        '/api/v1/admin/customers?page=1&page_size=100',
        '/api/v1/admin/vendors?page=1&page_size=100',
        '/api/v1/admin/hotels?page=1&page_size=100',
        '/api/v1/admin/vehicles?page=1&page_size=100',
      ];
      const responses = await Promise.all(endpoints.map(endpoint => apiCall(endpoint, 'GET')));
      const payloads = await Promise.all(responses.map(response => response.json().catch(() => ({}))));
      const failedIndex = responses.findIndex((response, index) => !response.ok || payloads[index]?.success === false);
      if (failedIndex >= 0) {
        throw new Error(payloads[failedIndex]?.message || payloads[failedIndex]?.detail || 'Unable to load reference options');
      }

      const [bookings, customers, vendors, hotels, vehicles] = payloads.map(getRows);
      setBookingOptions(bookings.map(booking => ({
        value: booking.id,
        label: [booking.booking_code || booking.code, booking.customer_name || booking.customer?.name, booking.travel_date ? formatDate(booking.travel_date) : null].filter(Boolean).join(' · ') || 'Booking',
        raw: booking,
      })).filter(option => option.value));
      setCustomerOptions(customers.map(customer => ({
        value: customer.id,
        label: [customer.name || customer.full_name || customer.customer_name || 'Customer', customer.email || customer.mobile].filter(Boolean).join(' · '),
      })).filter(option => option.value));
      setVendorOptions(vendors.map(vendor => ({
        value: vendor.id,
        label: [vendor.company_name || vendor.name || vendor.vendor_name || 'Vendor', vendor.vendor_code || vendor.code, vendor.email].filter(Boolean).join(' · '),
      })).filter(option => option.value));
      setHotelOptions(hotels.map(hotel => ({
        value: hotel.id,
        label: [hotel.name || 'Hotel', hotel.category, hotel.address].filter(Boolean).join(' · '),
      })).filter(option => option.value));
      setVehicleOptions(vehicles.map(vehicle => ({
        value: vehicle.id,
        label: [vehicle.name || 'Vehicle', vehicle.vehicle_type, vehicle.registration_number].filter(Boolean).join(' · '),
      })).filter(option => option.value));
      setReferencesLoaded(true);
    } catch (error) {
      handleApiError(error, 'Unable to load booking, customer, vendor, hotel, and vehicle options');
    } finally {
      setLoadingReferences(false);
    }
  }, [referencesLoaded, loadingReferences]);

  const openCreateTransaction = transactionType => {
    setEditingTransaction(null);
    setTransactionForm({
      ...emptyTransaction,
      transaction_type: transactionType,
      transaction_date: today,
    });
    loadReferenceOptions();
    setTransactionModalType(transactionType);
  };

  const openEditTransaction = transaction => {
    setEditingTransaction(transaction);
    setTransactionForm({
      transaction_type: transaction.transaction_type || 'INCOME',
      category: transaction.category || 'BOOKING_PAYMENT',
      expense_type: transaction.expense_type || 'OFFICE_EXPENDITURE',
      amount: transaction.amount ?? '',
      description: transaction.description || '',
      transaction_date: String(transaction.transaction_date || transaction.date || today).slice(0, 10),
      payment_method: transaction.payment_method || '',
      booking_id: transaction.booking_id || '',
      customer_id: transaction.customer_id || '',
      vendor_id: transaction.vendor_id || '',
      hotel_id: transaction.hotel_id || '',
      vehicle_id: transaction.vehicle_id || '',
      status: transaction.status || '',
    });
    loadReferenceOptions();
    setTransactionModalType(transaction.transaction_type || 'INCOME');
  };

  const saveTransaction = async event => {
    event.preventDefault();
    if (transactionForm.transaction_type === 'INCOME' && !transactionForm.category) {
      toast.error('Select a transaction category');
      return;
    }
    if (transactionForm.transaction_type === 'EXPENSE') {
      if (transactionForm.expense_type === 'VENDOR_PAYMENT' && !transactionForm.vendor_id) {
        toast.error('Select a vendor for this expense');
        return;
      }
      if (transactionForm.expense_type === 'HOTEL' && !transactionForm.hotel_id) {
        toast.error('Select a hotel for this expense');
        return;
      }
      if (transactionForm.expense_type === 'VEHICLE' && !transactionForm.vehicle_id) {
        toast.error('Select a vehicle for this expense');
        return;
      }
    }
    setSavingTransaction(true);
    const transactionType = transactionForm.transaction_type;
    const expenseType = transactionForm.expense_type;
    const body = {
      transaction_type: transactionType,
      category: transactionType === 'EXPENSE'
        ? expenseType === 'VENDOR_PAYMENT' ? 'VENDOR_PAYMENT' : 'ADJUSTMENT'
        : transactionForm.category,
      amount: Number(transactionForm.amount),
      description: transactionForm.description.trim(),
      transaction_date: transactionForm.transaction_date,
      status: transactionForm.status || 'COMPLETED',
      payment_method: transactionForm.payment_method ? String(transactionForm.payment_method).trim() : null,
      booking_id: transactionForm.booking_id ? String(transactionForm.booking_id).trim() : null,
      customer_id: transactionForm.customer_id ? String(transactionForm.customer_id).trim() : null,
      vendor_id: transactionForm.vendor_id ? String(transactionForm.vendor_id).trim() : null,
      expense_type: transactionType === 'EXPENSE' ? expenseType : null,
      hotel_id: transactionType === 'EXPENSE' && transactionForm.hotel_id ? transactionForm.hotel_id : null,
      vehicle_id: transactionType === 'EXPENSE' && transactionForm.vehicle_id ? transactionForm.vehicle_id : null,
    };
    try {
      const endpoint = editingTransaction
        ? `/api/v1/admin/financial/transactions/${editingTransaction.id}`
        : '/api/v1/admin/financial/transactions';
      const response = await apiCall(endpoint, editingTransaction ? 'PUT' : 'POST', body);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || `Unable to ${editingTransaction ? 'update' : 'create'} transaction`);
      toast.success(payload?.message || `Transaction ${editingTransaction ? 'updated' : 'created'} successfully`);
      setTransactionModalType(null);
      await loadTransactions(currentPage, pageSize);
    } catch (error) {
      handleApiError(error, `Unable to ${editingTransaction ? 'update' : 'create'} transaction`);
    } finally {
      setSavingTransaction(false);
    }
  };

  const removeTransaction = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    try {
      const response = await apiCall(`/api/v1/admin/financial/transactions/${deleteTarget.id}`, 'DELETE');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to delete transaction');
      toast.success(payload?.message || 'Transaction deleted');
      setDeleteTarget(null);
      await loadTransactions(currentPage, pageSize);
    } catch (error) {
      handleApiError(error, 'Unable to delete transaction');
    } finally {
      setDeleting(false);
    }
  };

  const approveExpense = async transaction => {
    setApprovingTransactionId(transaction.id);
    try {
      const response = await apiCall(
        `/api/v1/admin/financial/transactions/${transaction.id}/approve`,
        'POST',
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to approve expense');
      toast.success(payload?.message || 'Expense approved');
      await loadTransactions(currentPage, pageSize);
    } catch (error) {
      handleApiError(error, 'Unable to approve expense');
    } finally {
      setApprovingTransactionId(null);
    }
  };

  const downloadVoucher = async transaction => {
    setDownloadingVoucherId(transaction.id);
    try {
      const response = await apiCall(
        `/api/v1/admin/financial/transactions/${transaction.id}/voucher.pdf`,
        'GET',
      );
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.message || payload?.detail || 'Unable to download voucher');
      }
      await downloadPdfResponse(response, `${transaction.transaction_code || 'financial'}-voucher.pdf`);
      toast.success('Voucher downloaded');
    } catch (error) {
      handleApiError(error, 'Unable to download voucher');
    } finally {
      setDownloadingVoucherId(null);
    }
  };

  const generateReport = useCallback(async (event, customRange = dateRange, customType = reportType) => {
    if (event && event.preventDefault) event.preventDefault();
    setLoadingReport(true);
    try {
      const params = new URLSearchParams({ report_type: customType });
      if (customRange.start_date) params.set('start_date', customRange.start_date);
      if (customRange.end_date) params.set('end_date', customRange.end_date);
      const response = await apiCall(`/api/v1/admin/financial/reports?${params}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to generate report');
      setReport(payload?.data || null);
    } catch (error) {
      handleApiError(error, 'Unable to generate financial report');
    } finally {
      setLoadingReport(false);
    }
  }, [dateRange, reportType]);

  useEffect(() => {
    if (activeView === 'reports' && !report && !loadingReport) {
      generateReport();
    }
  }, [activeView, report, loadingReport, generateReport]);

  const reportTypes = [
    { id: 'income', label: 'Income', icon: ArrowDownLeft, color: 'emerald' },
    { id: 'expenses', label: 'Expenses', icon: ArrowUpRight, color: 'rose' },
    { id: 'referral_income', label: 'Referral', icon: Landmark, color: 'blue' },
    { id: 'all', label: 'All Activity', icon: Layers, color: 'cyan' },
  ];

  const datePresets = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    const toISO = d => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const thisMonthStart = new Date(year, month, 1);
    const thisMonthEnd = new Date(year, month + 1, 0);

    const lastMonthStart = new Date(year, month - 1, 1);
    const lastMonthEnd = new Date(year, month, 0);

    const last30Start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    const last30End = now;

    const thisYearStart = new Date(year, 0, 1);
    const thisYearEnd = new Date(year, 11, 31);

    return [
      { label: 'This Month', range: { start_date: toISO(thisMonthStart), end_date: toISO(thisMonthEnd) } },
      { label: 'Last Month', range: { start_date: toISO(lastMonthStart), end_date: toISO(lastMonthEnd) } },
      { label: 'Last 30 Days', range: { start_date: toISO(last30Start), end_date: toISO(last30End) } },
      { label: 'This Year', range: { start_date: toISO(thisYearStart), end_date: toISO(thisYearEnd) } },
    ];
  }, []);

  const applyPreset = preset => {
    setDateRange(preset.range);
    generateReport(undefined, preset.range, reportType);
  };

  const handleReportTypeSelect = type => {
    setReportType(type);
    generateReport(undefined, dateRange, type);
  };

  const downloadReport = async format => {
    setDownloadingFormat(format);
    try {
      const response = await apiCall('/api/v1/admin/financial/download', 'POST', {
        report_type: reportType,
        format,
        period,
        start_date: dateRange.start_date || null,
        end_date: dateRange.end_date || null,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.message || payload?.detail || 'Unable to download report');
      }
      const blob = await response.blob();
      const contentDisposition = response.headers.get('content-disposition') || '';
      const filename = contentDisposition.match(/filename="?([^";]+)"?/i)?.[1] || `financial_${reportType}.${format === 'excel' ? 'csv' : format}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Report downloaded');
    } catch (error) {
      handleApiError(error, 'Unable to download report');
    } finally {
      setDownloadingFormat('');
    }
  };

  const reportRows = useMemo(() => {
    if (Array.isArray(report?.rows)) return report.rows;
    if (Array.isArray(report?.items)) return report.items;
    return [];
  }, [report]);
  const reportTotal = report?.totals?.expenses
    ?? report?.totals?.income
    ?? report?.totals?.referral_income
    ?? report?.totals?.amount;

  const filteredReportRows = useMemo(() => {
    if (!reportSearchTerm.trim()) return reportRows;
    const q = reportSearchTerm.toLowerCase();
    return reportRows.filter(row => {
      if (!row || typeof row !== 'object') return false;
      return Object.values(row).some(val =>
        String(val ?? '').toLowerCase().includes(q)
      );
    });
  }, [reportRows, reportSearchTerm]);

  const reportColumns = useMemo(() => {
    const keys = new Set();
    reportRows.forEach(row => Object.keys(row || {}).forEach(key => keys.add(key)));
    return Array.from(keys);
  }, [reportRows]);

  const renderReportCell = (column, value) => {
    if (value == null || value === '') return '—';
    const col = column.toLowerCase();

    if (
      col.includes('amount') ||
      col.includes('income') ||
      col.includes('expense') ||
      col.includes('price') ||
      col.includes('cost') ||
      col.includes('profit') ||
      col.includes('balance') ||
      col.includes('total')
    ) {
      const num = Number(value);
      const isNegative = !Number.isNaN(num) && num < 0;
      const isPositive = !Number.isNaN(num) && num > 0;
      return (
        <span
          className={`font-semibold ${isNegative || col.includes('expense') ? 'text-danger' : isPositive && col.includes('income') ? 'text-success' : 'text-content'}`}
        >
          {formatAmount(value)}
        </span>
      );
    }

    if (col.includes('status')) {
      return (
        <span className={`inline-flex rounded-full px-3 py-0.5 text-xs font-semibold ${statusClass(value)}`}>
          {prettyLabel(value)}
        </span>
      );
    }

    if (col.includes('date') || col.includes('created_at') || col.includes('updated_at')) {
      return (
        <span className="whitespace-nowrap text-xs text-content-muted">
          {formatDate(value)}
        </span>
      );
    }

    if (col.includes('id') || col.includes('code') || col.includes('ref')) {
      return (
        <span className="font-mono text-xs text-content-subtle" title={String(value)}>
          {String(value)}
        </span>
      );
    }

    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    return String(value);
  };

  const applyFilters = event => {
    event.preventDefault();
    if (filterDraft.start_date && filterDraft.end_date && filterDraft.start_date > filterDraft.end_date) {
      toast.error('Start date must be before end date');
      return;
    }
    setCurrentPage(1);
    setFilters(filterDraft);
    setIsFilterModalOpen(false);
  };

  const clearAllFilters = () => {
    setFilters(emptyFilters);
    setFilterDraft(emptyFilters);
    setCurrentPage(1);
  };

  const handleSearchChange = (value) => {
    setFilters(prev => ({ ...prev, search: value }));
    setFilterDraft(prev => ({ ...prev, search: value }));
    setCurrentPage(1);
  };

  const activeFilterCount = Object.entries(filters).filter(([key, value]) => key !== 'search' && Boolean(value)).length;

  const renderTransactionForm = (transactionType, formId) => {
    const isExpense = transactionType === 'EXPENSE';
    return (
      <form id={formId} onSubmit={saveTransaction} className="grid gap-4 p-1 sm:grid-cols-2">
        <label className="text-sm font-medium text-content-muted">
          {isExpense ? 'Expense type' : 'Income category'}
          <SelectField
            required
            options={isExpense ? expenseTypeOptions : incomeCategoryOptions}
            value={(isExpense ? expenseTypeOptions : incomeCategoryOptions).find(option => (
              option.value === (isExpense ? transactionForm.expense_type : transactionForm.category)
            )) || null}
            onChange={option => setTransactionForm(current => ({
              ...current,
              [isExpense ? 'expense_type' : 'category']: option?.value || '',
            }))}
            isSearchable={false}
            className="mt-1"
            menuPlacement="auto"
            classNamePrefix="react-select"
          />
        </label>
        <label className="text-sm font-medium text-content-muted">
          Amount
          <NumericInput
            required
            min="0.01"
            step="0.01"
            value={transactionForm.amount}
            onValueChange={value => setTransactionForm(current => ({ ...current, amount: value }))}
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className="text-sm font-medium text-content-muted">
          Transaction date
          <CustomDatePicker
            value={transactionForm.transaction_date}
            onChange={value => setTransactionForm(current => ({ ...current, transaction_date: value }))}
            includeTime={false}
            placeholder="Choose transaction date"
          />
        </label>
        <label className="text-sm font-medium text-content-muted">
          Payment method
          <SelectField
            options={paymentMethodOptions}
            value={paymentMethodOptions.find(option => option.value === transactionForm.payment_method) || null}
            onChange={option => setTransactionForm(current => ({ ...current, payment_method: option?.value || '' }))}
            isSearchable
            isClearable
            placeholder="Select payment method..."
            className="mt-1"
            menuPlacement="auto"
            classNamePrefix="react-select"
          />
        </label>
        {editingTransaction && (
          <label className="text-sm font-medium text-content-muted">
            Transaction status
            <SelectField
              options={transactionEditStatusOptions}
              value={transactionEditStatusOptions.find(option => option.value === transactionForm.status) || null}
              onChange={option => setTransactionForm(current => ({ ...current, status: option?.value || '' }))}
              isSearchable={false}
              className="mt-1"
              menuPlacement="auto"
              classNamePrefix="react-select"
            />
          </label>
        )}
        <div>
          <label className="text-sm font-medium text-content-muted">Booking</label>
          <SelectField
            options={bookingOptions}
            value={bookingOptions.find(option => option.value === transactionForm.booking_id)
              || (transactionForm.booking_id ? { value: transactionForm.booking_id, label: editingTransaction?.booking_code || 'Selected booking' } : null)}
            onChange={option => setTransactionForm(current => ({
              ...current,
              booking_id: option?.value || '',
              customer_id: option?.raw?.customer_id || option?.raw?.customer?.id || current.customer_id,
            }))}
            isSearchable
            isClearable
            isLoading={loadingReferences}
            placeholder="Search bookings..."
            noOptionsMessage={() => loadingReferences ? 'Loading bookings...' : 'No bookings found'}
            menuPlacement="auto"
            classNamePrefix="react-select"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-content-muted">Customer</label>
          <SelectField
            options={customerOptions}
            value={customerOptions.find(option => option.value === transactionForm.customer_id)
              || (transactionForm.customer_id ? { value: transactionForm.customer_id, label: 'Selected customer' } : null)}
            onChange={option => setTransactionForm(current => ({ ...current, customer_id: option?.value || '' }))}
            isSearchable
            isClearable
            isLoading={loadingReferences}
            placeholder="Search customers..."
            noOptionsMessage={() => loadingReferences ? 'Loading customers...' : 'No customers found'}
            menuPlacement="auto"
            classNamePrefix="react-select"
          />
        </div>
        {isExpense && (
          <>
            <div>
              <label className="text-sm font-medium text-content-muted">Vendor (optional)</label>
              <SelectField
                options={vendorOptions}
                value={vendorOptions.find(option => option.value === transactionForm.vendor_id)
                  || (transactionForm.vendor_id ? { value: transactionForm.vendor_id, label: editingTransaction?.vendor_name || 'Selected vendor' } : null)}
                onChange={option => setTransactionForm(current => ({ ...current, vendor_id: option?.value || '' }))}
                isSearchable
                isClearable
                isLoading={loadingReferences}
                placeholder="Search vendors..."
                noOptionsMessage={() => loadingReferences ? 'Loading vendors...' : 'No vendors found'}
                menuPlacement="auto"
                classNamePrefix="react-select"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-content-muted">Hotel (optional)</label>
              <SelectField
                options={hotelOptions}
                value={hotelOptions.find(option => option.value === transactionForm.hotel_id)
                  || (transactionForm.hotel_id ? { value: transactionForm.hotel_id, label: editingTransaction?.hotel_name || 'Selected hotel' } : null)}
                onChange={option => setTransactionForm(current => ({ ...current, hotel_id: option?.value || '' }))}
                isSearchable
                isClearable
                isLoading={loadingReferences}
                placeholder="Search hotels..."
                noOptionsMessage={() => loadingReferences ? 'Loading hotels...' : 'No hotels found'}
                menuPlacement="auto"
                classNamePrefix="react-select"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-content-muted">Vehicle (optional)</label>
              <SelectField
                options={vehicleOptions}
                value={vehicleOptions.find(option => option.value === transactionForm.vehicle_id)
                  || (transactionForm.vehicle_id ? { value: transactionForm.vehicle_id, label: editingTransaction?.vehicle_name || 'Selected vehicle' } : null)}
                onChange={option => setTransactionForm(current => ({ ...current, vehicle_id: option?.value || '' }))}
                isSearchable
                isClearable
                isLoading={loadingReferences}
                placeholder="Search vehicles..."
                noOptionsMessage={() => loadingReferences ? 'Loading vehicles...' : 'No vehicles found'}
                menuPlacement="auto"
                classNamePrefix="react-select"
              />
            </div>
          </>
        )}
        <label className="text-sm font-medium text-content-muted sm:col-span-2">
          Description
          <textarea
            required
            rows={3}
            value={transactionForm.description}
            onChange={event => setTransactionForm(current => ({ ...current, description: event.target.value }))}
            className="mt-1 w-full rounded-xl border border-border bg-surface p-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            placeholder={isExpense ? 'e.g. Tea and office supplies' : 'Describe the income'}
          />
        </label>
        {isExpense && (
          <p className="sm:col-span-2 rounded-lg bg-warning-soft p-3 text-xs text-warning">
            New expenses require admin approval. Staff cannot edit or delete an expense after it is approved.
          </p>
        )}
      </form>
    );
  };

  const metrics = statistics ? [
    { key: 'total_income', label: 'Total income', icon: ArrowDownLeft, color: 'emerald' },
    { key: 'total_expenses', label: 'Total expenses', icon: ArrowUpRight, color: 'rose' },
    { key: 'referral_income', label: 'Referral income', icon: Landmark, color: 'blue' },
    { key: 'net_profit_loss', label: 'Net profit / loss', icon: Wallet, color: Number(statistics.net_profit_loss) < 0 ? 'rose' : 'cyan' },
  ] : [];
  const metricColors = {
    emerald: 'bg-success-soft text-success',
    rose: 'bg-danger-soft text-danger',
    blue: 'bg-info-soft text-info',
    cyan: 'bg-primary-soft text-primary',
  };

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-col gap-3 px-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-content">Financial management</h1>
          <p className="mt-1 text-sm text-content-subtle">Track transactions, review performance, and export financial reports.</p>
        </div>
        <div className="flex gap-2">
          {activeView === 'transactions' && (
            <button
              type="button"
              onClick={() => loadTransactions(currentPage, pageSize)}
              aria-label="Refresh transactions"
              title="Refresh transactions"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-content-muted"
            >
              <RefreshCw className={`h-4 w-4 ${loadingTransactions ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
          {activeView === 'transactions' && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => openCreateTransaction('INCOME')}
                aria-label="New income"
                className="page-primary-action page-primary-action-success whitespace-nowrap px-2 text-xs sm:px-4 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span><span className="sm:hidden">Income</span><span className="hidden sm:inline">New income</span></span>
              </button>
              <button
                type="button"
                onClick={() => openCreateTransaction('EXPENSE')}
                aria-label="New expense"
                className="page-primary-action page-primary-action-danger whitespace-nowrap px-2 text-xs sm:px-4 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span><span className="sm:hidden">Expense</span><span className="hidden sm:inline">New expense</span></span>
              </button>
            </div>
          )}
          {activeView === 'outstanding' && (
            <button
              type="button"
              onClick={() => loadOutstandingBookings(outstandingPage, outstandingPageSize)}
              aria-label="Refresh outstanding bookings"
              title="Refresh outstanding bookings"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-content-muted"
            >
              <RefreshCw className={`h-4 w-4 ${loadingOutstanding ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
          {activeView === 'reports' && (
            <button
              type="button"
              onClick={() => generateReport()}
              aria-label="Refresh report"
              title="Refresh report"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-content-muted"
            >
              <RefreshCw className={`h-4 w-4 ${loadingReport ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
          {activeView === 'statistics' && (
            <button
              type="button"
              onClick={loadStatistics}
              aria-label="Refresh statistics"
              title="Refresh statistics"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-content-muted"
            >
              <RefreshCw className={`h-4 w-4 ${loadingStatistics ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
        </div>
      </header>

      <nav aria-label="Financial views" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
        {views.map(view => {
          const Icon = view.icon;
          return (
            <button
              key={view.id}
              type="button"
              onClick={() => setActiveView(view.id)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition ${ activeView === view.id ? 'bg-primary text-inverse' : 'text-content-muted hover:bg-surface-muted' }`}
            >
              <Icon className="h-4 w-4" />
              {view.label}
            </button>
          );
        })}
      </nav>

      {/* Search & Filter Toolbar */}
      {activeView === 'transactions' && (
        <div className="flex items-center justify-start gap-2">
          <div className="relative min-w-0 w-full max-w-2xl flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
            <input
              value={filters.search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search transactions..."
              className="w-full max-w-2xl h-11 rounded-xl border border-border bg-surface pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFilterDraft(filters);
              loadReferenceOptions();
              setIsFilterModalOpen(true);
            }}
            className={`relative inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition sm:px-4 ${activeFilterCount > 0 ? 'border border-primary bg-primary-soft text-primary' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted'}`}
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filter</span>
            {activeFilterCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">
                {activeFilterCount}
              </span>
            )}
          </button>

          {(activeFilterCount > 0 || filters.search) && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-dashed border-border-strong px-3 text-xs font-semibold text-content-muted hover:bg-surface-muted"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          <span className="hidden shrink-0 text-sm text-content-subtle sm:block">
            {totalItems} record{totalItems === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {activeView === 'outstanding' && (
        <section className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-semibold text-content-muted">
              Search
              <input
                value={outstandingFilters.search}
                onChange={event => {
                  setOutstandingFilters(current => ({ ...current, search: event.target.value }));
                  setOutstandingPage(1);
                }}
                placeholder="Booking code or customer"
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-xs font-semibold text-content-muted">
              Booking status
              <SelectField
                options={[
                  { value: '', label: 'All statuses' },
                  ...['TENTATIVE', 'CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID', 'TRAVELLED', 'COMPLETED', 'ON_HOLD', 'CANCELLED', 'REFUNDED'].map(status => ({
                    value: status,
                    label: prettyLabel(status),
                  })),
                ]}
                value={[
                  { value: '', label: 'All statuses' },
                  ...['TENTATIVE', 'CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID', 'TRAVELLED', 'COMPLETED', 'ON_HOLD', 'CANCELLED', 'REFUNDED'].map(status => ({
                    value: status,
                    label: prettyLabel(status),
                  })),
                ].find(option => option.value === outstandingFilters.status) || null}
                onChange={option => {
                  setOutstandingFilters(current => ({ ...current, status: option?.value || '' }));
                  setOutstandingPage(1);
                }}
                isSearchable={false}
                className="mt-1"
                menuPlacement="auto"
              />
            </label>
            <label className="text-xs font-semibold text-content-muted">
              Minimum due
              <NumericInput
                min="0"
                value={outstandingFilters.min_due}
                onValueChange={value => {
                  setOutstandingFilters(current => ({ ...current, min_due: value }));
                  setOutstandingPage(1);
                }}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-xs font-semibold text-content-muted">
              Maximum due
              <NumericInput
                min="0"
                value={outstandingFilters.max_due}
                onValueChange={value => {
                  setOutstandingFilters(current => ({ ...current, max_due: value }));
                  setOutstandingPage(1);
                }}
                className={`${inputClass} mt-1`}
              />
            </label>
          </div>

          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            {loadingOutstanding ? (
              <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-content-subtle"><RefreshCw className="h-4 w-4 animate-spin" />Loading outstanding bookings...</div>
            ) : outstandingBookings.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center gap-2 text-center">
                <Wallet className="h-9 w-9 text-content-muted" />
                <p className="text-sm font-semibold text-content-muted">No outstanding bookings found</p>
                <p className="text-xs text-content-subtle">Try changing the filters or search term.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <ManagementTable><table className="min-w-full text-left text-sm">
                  <thead className="bg-surface-muted text-xs uppercase tracking-wide text-content-subtle">
                    <tr><th className="px-4 py-3">Booking</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Departure</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Paid</th><th className="px-4 py-3 text-right">Due</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {outstandingBookings.map(booking => (
                      <tr key={booking.booking_id} className="hover:bg-surface-muted/70">
                        <td className="px-4 py-3"><p className="font-semibold text-content">{booking.booking_code || 'Booking'}</p><p className="text-xs text-content-subtle">Created {formatDate(booking.created_at)}</p></td>
                        <td className="px-4 py-3"><p className="font-medium text-content">{booking.customer_name || '—'}</p><p className="text-xs text-content-subtle">{booking.customer_email || booking.customer_mobile || '—'}</p></td>
                        <td className="px-4 py-3"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClass(booking.status)}`}>{prettyLabel(booking.status || 'Unknown')}</span></td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-content-subtle">{formatDate(booking.departure_date)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-content-muted">{formatAmount(booking.total_amount, booking.currency)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-content-muted">{formatAmount(booking.paid_amount, booking.currency)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-danger">{formatAmount(booking.due_amount, booking.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></ManagementTable>
              </div>
            )}
          </section>
          <Pagination
            currentPage={outstandingPage}
            totalItems={outstandingTotalItems}
            itemsPerPage={outstandingPageSize}
            onPageChange={setOutstandingPage}
            onLimitChange={limit => {
              setOutstandingPageSize(limit);
              setOutstandingPage(1);
            }}
          />
        </section>
      )}

      {activeView === 'transactions' && (
        <>
          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            {loadingTransactions ? <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-content-subtle"><RefreshCw className="h-4 w-4 animate-spin" />Loading transactions...</div> : transactions.length === 0 ? <div className="flex min-h-56 flex-col items-center justify-center gap-2 text-center"><Wallet className="h-9 w-9 text-content-muted" /><p className="text-sm font-semibold text-content-muted">No transactions found</p><p className="text-xs text-content-subtle">Adjust filters or add a financial transaction.</p></div> : <ManagementTable><table className="w-full table-fixed text-left text-sm">
              <colgroup>
                <col className="w-[21%]" />
                <col className="w-[13%]" />
                <col className="w-[12%]" />
                <col className="w-[13%]" />
                <col className="w-[15%]" />
                <col className="w-[16%]" />
                <col className="w-[10%]" />
              </colgroup>
              <thead className="bg-surface-muted text-xs uppercase tracking-wide text-content-subtle"><tr><th className="px-2 py-3 sm:px-3">Transaction</th><th className="px-2 py-3 sm:px-3">Type / Category</th><th className="px-2 py-3 sm:px-3">Related record</th><th className="px-2 py-3 sm:px-3">Date</th><th className="px-2 py-3 sm:px-3">Amount</th><th className="px-2 py-3 sm:px-3">Status</th><th className="px-1 py-3 text-right sm:px-2">Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {transactions.map((transaction, index) => {
                  const isExpense = transaction.transaction_type === 'EXPENSE';
                  const isApprovedExpense = isExpense && transaction.expense_approval_status !== 'PENDING';
                  const approvalStatus = transaction.expense_approval_status || 'APPROVED';
                  const approvalDetailsKey = `financial-approval-${transaction.id || index}`;
                  const approvalDetailsOpen = expandedApprovalId === approvalDetailsKey;
                  const canManage = isAdmin || !isApprovedExpense;
                  const actions = [{
                    label: downloadingVoucherId === transaction.id ? 'Downloading voucher...' : 'Download voucher',
                    icon: <Download className="h-4 w-4 text-primary" />,
                    onClick: () => downloadVoucher(transaction),
                  }];
                  if (isAdmin && isExpense && transaction.expense_approval_status === 'PENDING') {
                    actions.push({
                      label: approvingTransactionId === transaction.id ? 'Approving expense...' : 'Approve expense',
                      icon: <Wallet className="h-4 w-4 text-success" />,
                      onClick: () => approveExpense(transaction),
                    });
                  }
                  if (canManage) {
                    actions.push(
                      {
                        label: 'Edit transaction',
                        icon: <Pencil className="h-4 w-4 text-info" />,
                        onClick: () => openEditTransaction(transaction),
                      },
                      {
                        label: 'Delete transaction',
                        icon: <Trash2 className="h-4 w-4 text-danger" />,
                        onClick: () => setDeleteTarget(transaction),
                        className: 'text-danger',
                      },
                    );
                  }
                  return (
                    <tr key={transaction.id || index} className="hover:bg-surface-muted/70">
                      <td className="max-w-xs px-2 py-3 sm:px-3">
                        <p className="truncate font-semibold text-content">
                          {transaction.description || transaction.reference_number || `Transaction ${index + 1}`}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-content-subtle">
                          {transaction.transaction_code || transaction.reference_number || '—'}
                        </p>
                      </td>
                      <td className="px-2 py-3 sm:px-3">
                        <p className="font-medium text-content">
                          {prettyLabel(transaction.transaction_type || 'Transaction')}
                        </p>
                        <p className="text-xs text-content-subtle">
                          {prettyLabel(transaction.expense_type || transaction.category || 'Uncategorized')}
                        </p>
                      </td>
                      <td className="break-words px-2 py-3 text-xs text-content-muted sm:px-3">
                        {[transaction.booking_code, transaction.customer_name, transaction.vendor_name, transaction.hotel_name, transaction.vehicle_name].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-xs text-content-subtle sm:px-3">
                        {formatDate(transaction.transaction_date || transaction.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 font-semibold text-content sm:px-3">
                        {formatAmount(transaction.amount, transaction.currency)}
                      </td>
                      <td className="px-2 py-3 sm:px-3">
                        <span className={`inline-flex max-w-full flex-wrap rounded-full px-3 py-1 text-xs font-semibold ${statusClass(transaction.status)}`}>
                          {prettyLabel(transaction.status || 'Unknown')}
                        </span>
                        {isExpense && (
                          <div className="mt-1">
                            {approvalStatus === 'APPROVED' ? (
                              <span
                                ref={approvalDetailsOpen ? approvalDetailsRef : null}
                                className="relative inline-flex"
                              >
                                <button
                                  type="button"
                                  aria-expanded={approvalDetailsOpen}
                                  aria-describedby={approvalDetailsOpen ? approvalDetailsKey : undefined}
                                  onClick={() => setExpandedApprovalId((current) => (
                                    current === approvalDetailsKey ? null : approvalDetailsKey
                                  ))}
                                  className={`inline-flex max-w-full whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${statusClass(approvalStatus)}`}
                                >
                                  {prettyLabel(approvalStatus)}
                                </button>
                                {approvalDetailsOpen && (
                                  <span
                                    id={approvalDetailsKey}
                                    role="tooltip"
                                    className="absolute bottom-full left-0 z-20 mb-2 w-max max-w-[16rem] break-words rounded-lg border border-border bg-surface px-3 py-2 text-xs font-normal text-content-muted shadow-lg"
                                  >
                                    Approved by: <span className="font-semibold text-content">{transaction.approved_by_name || 'Not recorded'}</span>
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className={`inline-flex max-w-full whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${statusClass(approvalStatus)}`}>
                                {prettyLabel(approvalStatus)}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-1 py-3 text-right sm:px-2">
                        <ActionMenu menuId={`financial-${transaction.id || index}`} actions={actions} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></ManagementTable>}
          </section>

          {/* Pagination */}
          {totalItems > 0 && (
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
          )}
        </>
      )}

      {activeView === 'statistics' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-end">
            <label className="min-w-40 flex-1 text-xs font-semibold text-content-muted">Reporting period<SelectField options={periodOptions} value={periodOptions.find(option => option.value === period) || null} onChange={option => setPeriod(option?.value || 'monthly')} isSearchable={false} className="mt-1" menuPlacement="auto" classNamePrefix="react-select" /></label>
            <label className="flex-1 text-xs font-semibold text-content-muted">Start date<CustomDatePicker value={dateRange.start_date} onChange={value => setDateRange({ ...dateRange, start_date: value })} includeTime={false} placeholder="Choose start date" /></label>
            <label className="flex-1 text-xs font-semibold text-content-muted">End date<CustomDatePicker value={dateRange.end_date} onChange={value => setDateRange({ ...dateRange, end_date: value })} includeTime={false} placeholder="Choose end date" /></label>
            <button type="button" onClick={loadStatistics} disabled={loadingStatistics} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-inverse disabled:opacity-60"><CalendarDays className="h-4 w-4" />Update</button>
          </div>
          {loadingStatistics ? <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-content-subtle"><RefreshCw className="h-4 w-4 animate-spin" />Loading statistics...</div> : statistics ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(metric => { const Icon = metric.icon; return <article key={metric.key} className="rounded-2xl border border-border bg-surface p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-content-subtle">{metric.label}</p><span className={`rounded-xl p-2 ${metricColors[metric.color]}`}><Icon className="h-4 w-4" /></span></div><p className="mt-4 text-2xl font-bold text-content">{formatAmount(statistics[metric.key])}</p><p className="mt-2 text-xs text-content-subtle">{statistics.start_date || 'Period start not specified'}{statistics.end_date ? `to ${statistics.end_date}` : ''}</p></article>; })}</div> : <div className="p-12 text-center text-sm text-content-subtle">No statistics available.</div>}
        </section>
      )}

      {activeView === 'reports' && (
        <section className="space-y-5">
          {/* Controls Card */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-4">
              {/* Statement Type Segmented Control */}
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-content-subtle">
                  Select Statement Type
                </span>
                <div className="mt-2 grid grid-cols-1 min-[340px]:grid-cols-2 gap-2 sm:grid-cols-4">
                  {reportTypes.map(rt => {
                    const Icon = rt.icon;
                    const isActive = reportType === rt.id;
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => handleReportTypeSelect(rt.id)}
                        className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition sm:text-sm ${isActive ? 'border border-primary bg-primary-soft/80 text-primary shadow-sm' : 'border border-border bg-surface-muted/50 text-content-muted hover:border-border-strong hover:bg-surface-muted/70'}`}
                      >
                        <Icon className={`h-4 w-4 ${isActive ? 'text-primary' : 'text-content-subtle'}`} />
                        <span>{rt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Period Presets */}
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-content-subtle">
                  Quick Date Presets
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {datePresets.map(preset => {
                    const isActive =
                      dateRange.start_date === preset.range.start_date &&
                      dateRange.end_date === preset.range.end_date;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${ isActive ? 'bg-primary text-inverse shadow-sm shadow-primary/25' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted' }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Date Range & Action Buttons */}
              <form onSubmit={generateReport} className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-end">
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-content-muted">
                    From date
                    <div className="relative mt-1">
                      <CustomDatePicker
                        value={dateRange.start_date}
                        onChange={value => setDateRange({ ...dateRange, start_date: value })}
                        includeTime={false}
                        placeholder="Choose from date"
                      />
                    </div>
                  </label>
                  <label className="text-xs font-semibold text-content-muted">
                    To date
                    <div className="relative mt-1">
                      <CustomDatePicker
                        value={dateRange.end_date}
                        onChange={value => setDateRange({ ...dateRange, end_date: value })}
                        includeTime={false}
                        placeholder="Choose to date"
                      />
                    </div>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={loadingReport}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-inverse shadow-sm hover:bg-primary-hover disabled:opacity-60 sm:flex-none"
                  >
                    <ChartNoAxesCombined className={`h-4 w-4 ${loadingReport ? 'animate-spin' : ''}`} />
                    <span>{loadingReport ? 'Generating...' : 'Generate report'}</span>
                  </button>

                  <div className="flex flex-1 items-center gap-1.5 sm:flex-none">
                    <span className="hidden text-xs font-semibold text-content-subtle sm:inline">Export:</span>
                    {[
                      { format: 'csv', label: 'CSV', color: 'border border-success bg-success-soft text-success hover:bg-success-soft' },
                      { format: 'excel', label: 'Excel', color: 'border border-info bg-info-soft text-info hover:bg-info-soft' },
                      { format: 'pdf', label: 'PDF', color: 'border border-danger bg-danger-soft text-danger hover:bg-danger-soft' },
                    ].map(({ format, label, color }) => (
                      <button
                        key={format}
                        type="button"
                        disabled={Boolean(downloadingFormat)}
                        onClick={() => downloadReport(format)}
                        title={`Download as ${label}`}
                        className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50 sm:flex-none ${color}`}
                      >
                        <Download className={`h-3.5 w-3.5 ${downloadingFormat === format ? 'animate-bounce' : ''}`} />
                        <span>{downloadingFormat === format ? '...' : label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Loading state */}
          {loadingReport && (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface p-8 text-center">
              <RefreshCw className="h-7 w-7 animate-spin text-primary" />
              <p className="text-sm font-semibold text-content-muted">Generating report statement...</p>
              <p className="text-xs text-content-subtle">Aggregating records for {dateRange.start_date || 'start'} to {dateRange.end_date || 'today'}</p>
            </div>
          )}

          {/* No Report yet state */}
          {!report && !loadingReport && (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface p-8 text-center">
              <div className="rounded-2xl bg-surface-muted p-4">
                <FileText className="h-8 w-8 text-content-subtle" />
              </div>
              <div>
                <p className="text-base font-semibold text-content">No report generated yet</p>
                <p className="mt-1 text-xs text-content-subtle">Select a statement type and date range above, then click Generate report.</p>
              </div>
              <button
                type="button"
                onClick={() => generateReport()}
                className="mt-2 inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-inverse hover:bg-primary-hover"
              >
                <ChartNoAxesCombined className="h-3.5 w-3.5" />
                Generate this month's report
              </button>
            </div>
          )}

          {/* Report Data display */}
          {report && !loadingReport && (
            <div className="space-y-5">
              {reportTotal !== undefined && (
                <div className="rounded-2xl border border-primary bg-primary-soft p-4">
                  <p className="text-sm font-medium text-primary">
                    {reportType === 'expenses' ? 'Net expenses' : 'Report total'}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-primary">
                    {formatAmount(reportTotal)}
                  </p>
                  {reportType === 'expenses' && (
                    <p className="mt-1 text-xs text-primary">
                      Reversed vendor payments remain visible in transaction history and are excluded from net expenses.
                    </p>
                  )}
                </div>
              )}
              {/* Table Card */}
              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-content">Report Details</h2>
                    <p className="text-xs text-content-subtle">
                      Showing {filteredReportRows.length} of {reportRows.length} total entries
                    </p>
                  </div>
                  {reportRows.length > 0 && (
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
                      <input
                        value={reportSearchTerm}
                        onChange={e => setReportSearchTerm(e.target.value)}
                        placeholder="Search report entries..."
                        className="h-11 w-full max-w-2xl rounded-xl border border-border bg-surface pl-9 pr-3 text-sm text-content-muted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    </div>
                  )}
                </div>

                {filteredReportRows.length > 0 && reportColumns.length > 0 ? (
                  <div className="overflow-x-auto">
                    <ManagementTable>
                      <table className="min-w-full text-left text-sm">
                        <thead className="bg-surface-muted text-xs uppercase tracking-wide text-content-subtle">
                          <tr>
                            {reportColumns.map(column => (
                              <th key={column} className="whitespace-nowrap px-4 py-3 font-semibold">
                                {prettyLabel(column)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {filteredReportRows.map((row, index) => (
                            <tr key={row.id || index} className="hover:bg-surface-muted/70">
                              {reportColumns.map(column => (
                                <td key={column} className="max-w-sm px-4 py-3 text-xs">
                                  {renderReportCell(column, row[column])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </ManagementTable>
                  </div>
                ) : (
                  <div className="p-12 text-center text-sm text-content-subtle">
                    {reportSearchTerm ? 'No report entries match your search.' : 'No statement rows for this period.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <Modal
        isOpen={isFilterModalOpen}
        onClose={() => { setFilterDraft(filters); setIsFilterModalOpen(false); }}
        title="Filter transactions"
        icon={Filter}
        size="lg"
        footer={<div className="flex w-full flex-col-reverse justify-between gap-3 sm:flex-row"><button type="button" onClick={() => { setFilterDraft(emptyFilters); setFilters(emptyFilters); setCurrentPage(1); setIsFilterModalOpen(false); }} className="inline-flex h-11 items-center rounded-xl px-3 text-sm font-semibold text-content-muted hover:bg-surface-muted">Clear filters</button><div className="flex justify-end gap-2"><button type="button" onClick={() => { setFilterDraft(filters); setIsFilterModalOpen(false); }} className="inline-flex h-11 items-center justify-center rounded-xl border border-border-strong px-4 text-sm font-semibold text-content-muted">Cancel</button><button type="submit" form="financial-filter-form" className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-inverse hover:bg-primary-hover">Apply filters</button></div></div>}
      >
        <form id="financial-filter-form" onSubmit={applyFilters} className="grid gap-4 p-1 sm:grid-cols-2">
          <label className="text-sm font-medium text-content-muted sm:col-span-2">Search<div className="relative mt-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" /><input autoFocus value={filterDraft.search} onChange={event => setFilterDraft({ ...filterDraft, search: event.target.value })} className={`${inputClass} max-w-2xl pl-9`} placeholder="Search transactions" /></div></label>
          <label className="text-sm font-medium text-content-muted">Transaction type<SelectField options={transactionTypeOptions} value={transactionTypeOptions.find(option => option.value === filterDraft.transaction_type) || transactionTypeOptions[0]} onChange={option => setFilterDraft({ ...filterDraft, transaction_type: option?.value || '' })} isSearchable={false} className="mt-1" menuPlacement="auto" classNamePrefix="react-select" /></label>
          <label className="text-sm font-medium text-content-muted">Status<SelectField options={transactionStatusOptions} value={transactionStatusOptions.find(option => option.value === filterDraft.status) || transactionStatusOptions[0]} onChange={option => setFilterDraft({ ...filterDraft, status: option?.value || '' })} isSearchable={false} className="mt-1" menuPlacement="auto" classNamePrefix="react-select" /></label>
          <label className="text-sm font-medium text-content-muted">Expense approval<SelectField options={approvalFilterOptions} value={approvalFilterOptions.find(option => option.value === filterDraft.approval_status) || approvalFilterOptions[0]} onChange={option => setFilterDraft({ ...filterDraft, approval_status: option?.value || '' })} isSearchable={false} className="mt-1" menuPlacement="auto" classNamePrefix="react-select" /></label>
          <label className="text-sm font-medium text-content-muted">Payment method<SelectField options={paymentMethodFilterOptions} value={paymentMethodFilterOptions.find(option => option.value === filterDraft.payment_method) || paymentMethodFilterOptions[0]} onChange={option => setFilterDraft({ ...filterDraft, payment_method: option?.value || '' })} isSearchable className="mt-1" menuPlacement="auto" classNamePrefix="react-select" /></label>
          <label className="text-sm font-medium text-content-muted">Category<input value={filterDraft.category} onChange={event => setFilterDraft({ ...filterDraft, category: event.target.value })} className={`${inputClass} mt-1`} placeholder="Category" /></label>
          <label className="text-sm font-medium text-content-muted">Booking<SelectField options={bookingOptions} value={bookingOptions.find(option => option.value === filterDraft.booking_id) || (filterDraft.booking_id ? { value: filterDraft.booking_id, label: 'Selected booking' } : null)} onChange={option => setFilterDraft({ ...filterDraft, booking_id: option?.value || '' })} isSearchable isClearable isLoading={loadingReferences} className="mt-1" placeholder="Search bookings..." noOptionsMessage={() => loadingReferences ? 'Loading bookings...' : 'No bookings found'} menuPlacement="auto" classNamePrefix="react-select" /></label>
          <label className="text-sm font-medium text-content-muted">Customer<SelectField options={customerOptions} value={customerOptions.find(option => option.value === filterDraft.customer_id) || (filterDraft.customer_id ? { value: filterDraft.customer_id, label: 'Selected customer' } : null)} onChange={option => setFilterDraft({ ...filterDraft, customer_id: option?.value || '' })} isSearchable isClearable isLoading={loadingReferences} className="mt-1" placeholder="Search customers..." noOptionsMessage={() => loadingReferences ? 'Loading customers...' : 'No customers found'} menuPlacement="auto" classNamePrefix="react-select" /></label>
          <label className="text-sm font-medium text-content-muted sm:col-span-2">Vendor<SelectField options={vendorOptions} value={vendorOptions.find(option => option.value === filterDraft.vendor_id) || (filterDraft.vendor_id ? { value: filterDraft.vendor_id, label: 'Selected vendor' } : null)} onChange={option => setFilterDraft({ ...filterDraft, vendor_id: option?.value || '' })} isSearchable isClearable isLoading={loadingReferences} className="mt-1" placeholder="Search vendors..." noOptionsMessage={() => loadingReferences ? 'Loading vendors...' : 'No vendors found'} menuPlacement="auto" classNamePrefix="react-select" /></label>
          <div className="grid gap-4 sm:grid-cols-2 sm:col-span-2">
            <label className="text-sm font-medium text-content-muted">Start date<CustomDatePicker value={filterDraft.start_date} onChange={value => setFilterDraft({ ...filterDraft, start_date: value })} includeTime={false} placeholder="Choose start date" /></label>
            <label className="text-sm font-medium text-content-muted">End date<CustomDatePicker value={filterDraft.end_date} onChange={value => setFilterDraft({ ...filterDraft, end_date: value })} includeTime={false} placeholder="Choose end date" /></label>
          </div>
        </form>
      </Modal>

      {['INCOME', 'EXPENSE'].map(transactionType => {
        const formId = `${transactionType.toLowerCase()}-transaction-form`;
        const label = transactionType === 'INCOME' ? 'income' : 'expense';
        const isOpen = transactionModalType === transactionType;
        return (
          <Modal
            key={transactionType}
            isOpen={isOpen}
            onClose={() => !savingTransaction && setTransactionModalType(null)}
            title={editingTransaction ? `Edit ${label} transaction` : `New ${label}`}
            icon={Wallet}
            size="lg"
            footer={(
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransactionModalType(null)}
                  disabled={savingTransaction}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-border-strong px-4 text-sm font-semibold text-content-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form={formId}
                  disabled={savingTransaction}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-inverse disabled:opacity-60"
                >
                  {savingTransaction ? 'Saving...' : editingTransaction ? 'Save changes' : `Create ${label}`}
                </button>
              </div>
            )}
          >
            {renderTransactionForm(transactionType, formId)}
          </Modal>
        );
      })}
      <ConfirmDeleteModal isOpen={Boolean(deleteTarget)} onClose={() => !deleting && setDeleteTarget(null)} onConfirm={removeTransaction} confirming={deleting} itemLabel={deleteTarget?.description || deleteTarget?.transaction_code || 'this transaction'} title="Delete transaction" message="This transaction and its associated ledger entries will be permanently deleted when permitted." />
    </div>
  );
};

export default FinancialManagement;
