import React, { useCallback, useEffect, useRef, useState } from 'react';
import ManagementTable from '../component/common/ManagementTable';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Eye, FileText, Filter, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import Modal from '../component/common/Modal';
import ManagementWizardPage from '../component/common/ManagementWizardPage';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import CustomDatePicker from '../component/common/CustomDatePicker';
import Pagination from '../component/common/PaginationComponent';
import ActionMenu from '../component/common/ActionMenu';
import SelectField from '../component/common/SelectField';
import PhoneInput from '../component/common/PhoneInput';
import { useEnums } from '../context/EnumsContext';
import { apiCall, handleApiError } from '../utils/apiCall';
import useDebouncedValue from '../hooks/useDebouncedValue';
import { sanitizeNumericInput } from '../utils/inputValidation';

const inputClass = 'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const emptyTraveller = { full_name: '', gender: '', date_of_birth: '', mobile: '', email: '', relationship_to_customer: '', is_primary: false };
const emptyHotel = { hotel_id: '', hotel_name: '', check_in: '', check_out: '', nights: 1, room_count: 1, room_type: '', cost_per_room: '0' };
const emptyVehicle = { vehicle_id: '', vehicle_name: '', vehicle_type: 'ANY', start_date: '', end_date: '', rental_minutes: 1, quantity: 1, cost_per_vehicle: '0' };
const defaultForm = { customer_id: '', enquiry_id: '', quotation_id: '', destination_id: '', package_id: '', variant_id: '', departure_id: '', departure_date: '', return_date: '', adult_count: '1', child_count: '0', senior_count: '0', total_selling_price: '0', advance_received: '0', payment_mode: 'CASH', sales_account_id: '', source: 'OFFLINE', special_notes: '', travellers: [{ ...emptyTraveller }], hotels: [], vehicles: [] };
const getPerPersonSellingPrice = (variant) => {
  const value = variant?.selling_price || variant?.list_price || variant?.price;
  if (value == null || value === '') return null;
  const price = Number(value);
  return Number.isFinite(price) ? price : null;
};
const calculateTotalSellingPrice = (price, formValues) => price * (
  (Number(formValues.adult_count) || 0)
  + (Number(formValues.child_count) || 0)
  + (Number(formValues.senior_count) || 0)
);

const bookingStatuses = ['TENTATIVE', 'CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID', 'TRAVELLED', 'COMPLETED', 'ON_HOLD', 'CANCELLED', 'REFUNDED'];
const bookingSources = ['APP', 'WEBSITE', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'PHONE', 'WALK_IN', 'EXISTING_CUSTOMER', 'REFERRAL', 'B2B', 'OFFLINE', 'OTHER'];
const paymentMethods = ['WALLET', 'RAZORPAY', 'UPI', 'CASH', 'BANK_TRANSFER', 'NET_BANKING', 'CARD', 'OFFLINE', 'OTHER'];

const fallbackEnumOptions = (values) => values.map((value) => ({ value, label: value.toLowerCase().replaceAll('_', ' ') }));
const statusClasses = {
  TENTATIVE: 'bg-warning-soft text-warning',
  CONFIRMED: 'bg-success-soft text-success',
  PARTIALLY_PAID: 'bg-info-soft text-info',
  FULLY_PAID: 'bg-success-soft text-success',
  TRAVELLED: 'bg-primary-soft text-primary',
  COMPLETED: 'bg-primary-soft text-primary',
  ON_HOLD: 'bg-primary-soft text-primary',
  CANCELLED: 'bg-danger-soft text-danger',
  REFUNDED: 'bg-surface-muted text-content-muted',
};
const steps = [
  { id: 1, label: 'References', description: 'Choose a customer, enquiry, quotation, and trip inventory.' },
  { id: 2, label: 'Trip & Dates', description: 'Set travel dates, passenger counts, hotels, and transport.' },
  { id: 3, label: 'Commercial', description: 'Enter the selling price, payment details, and booking source.' },
  { id: 4, label: 'Travellers', description: 'Add traveller details and select the primary traveller.' },
];
const referenceEndpoints = {
  customer_id: '/api/v1/admin/customers?page=1&page_size=100',
  enquiry_id: '/api/v1/admin/enquiries?page=1&page_size=100',
  quotation_id: '/api/v1/admin/quotations?page=1&page_size=100',
  destination_id: '/api/v1/admin/destinations?page=1&page_size=100',
  package_id: '/api/v1/admin/tour-packages?page=1&page_size=100',
  sales_account_id: '/api/v1/admin/account?page=1&page_size=100',
  hotel_id: '/api/v1/admin/hotels?page=1&page_size=100',
  vehicle_id: '/api/v1/admin/vehicles?page=1&page_size=100',
};

const BookingManagementWizard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isCreatePage = location.pathname === '/bookings/new';
  const { getEnumOptions } = useEnums();
  const apiBookingSources = getEnumOptions('BookingSource');
  const bookingSourceOptions = apiBookingSources.length ? apiBookingSources : fallbackEnumOptions(bookingSources);
  const paymentMethodOptions = getEnumOptions('PaymentMethod').length ? getEnumOptions('PaymentMethod') : fallbackEnumOptions(paymentMethods);
  const genderOptions = getEnumOptions('Gender').length ? getEnumOptions('Gender') : fallbackEnumOptions(['MALE', 'FEMALE', 'OTHER']);
  const roomTypeOptions = getEnumOptions('RoomType');
  const vehicleTypeOptions = getEnumOptions('VehicleType');

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const createSubmitRequested = useRef(false);
  const [customerSource, setCustomerSource] = useState('CUSTOMER');
  const [tripSelection, setTripSelection] = useState('PACKAGE');
  const [createStep, setCreateStep] = useState(1);
  const [references, setReferences] = useState({});
  const [referencesLoading, setReferencesLoading] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Filters & Pagination matching ADMIN_BOOKINGS_API.md
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const loadBookings = useCallback(async (currentPage = page, pageSize = limit) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        page_size: String(pageSize),
      });
      if (statusFilter) params.append('status', statusFilter);
      if (sourceFilter) params.append('source', sourceFilter);
      if (debouncedSearch.trim()) params.append('search', debouncedSearch.trim());

      const response = await apiCall(`/api/v1/admin/bookings?${params.toString()}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to fetch bookings');
      setBookings(Array.isArray(payload?.data) ? payload.data : []);
      setTotalItems(Number(payload?.pagination?.total_items ?? payload?.data?.length ?? 0));
    } catch (error) {
      handleApiError(error, 'Unable to load bookings');
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter, sourceFilter, debouncedSearch]);

  useEffect(() => {
    if (debouncedSearch !== searchQuery) return;
    if (!isCreatePage) loadBookings(page, limit);
  }, [loadBookings, page, limit, isCreatePage, debouncedSearch, searchQuery]);

  const loadQuotationsForEnquiry = useCallback(async (enquiryId) => {
    if (!enquiryId) {
      setReferences((current) => ({ ...current, quotation_id: [] }));
      return;
    }
    setReferencesLoading((current) => ({ ...current, quotation_id: true }));
    try {
      const response = await apiCall(`/api/v1/admin/quotations?enquiry_id=${encodeURIComponent(enquiryId)}&page=1&page_size=100`, 'GET');
      const payload = await response.json().catch(() => ({}));
      const records = response.ok && Array.isArray(payload?.data) ? payload.data : [];
      setReferences((current) => ({ ...current, quotation_id: records }));
    } catch (error) {
      handleApiError(error, 'Unable to load quotations for enquiry');
      setReferences((current) => ({ ...current, quotation_id: [] }));
    } finally {
      setReferencesLoading((current) => ({ ...current, quotation_id: false }));
    }
  }, []);

  const loadReference = useCallback(async (field) => {
    if (field === 'quotation_id') {
      if (form.enquiry_id) {
        await loadQuotationsForEnquiry(form.enquiry_id);
      }
      return;
    }
    if (!referenceEndpoints[field] || references[field] || referencesLoading[field]) return;
    setReferencesLoading((current) => ({ ...current, [field]: true }));
    try {
      const response = await apiCall(referenceEndpoints[field], 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || `Unable to load ${field.replace('_id', '')}`);
      const records = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload?.data?.items) ? payload.data.items : Array.isArray(payload?.data?.results) ? payload.data.results : Array.isArray(payload?.items) ? payload.items : Array.isArray(payload?.results) ? payload.results : [];
      setReferences((current) => ({ ...current, [field]: records }));
    } catch (error) {
      handleApiError(error, `Unable to load ${field.replace('_id', '')}`);
    } finally {
      setReferencesLoading((current) => ({ ...current, [field]: false }));
    }
  }, [form.enquiry_id, references, referencesLoading, loadQuotationsForEnquiry]);

  useEffect(() => {
    if (location.state?.enquiry_id || location.state?.quotation_id) {
      const { enquiry_id, quotation_id, customer_id } = location.state;
      setCustomerSource('ENQUIRY');
      setCreateStep(1);
      setForm((current) => ({
        ...current,
        enquiry_id: enquiry_id || current.enquiry_id,
        quotation_id: quotation_id || current.quotation_id,
        customer_id: customer_id || current.customer_id,
      }));
      loadReference('enquiry_id');
      if (enquiry_id) {
        loadQuotationsForEnquiry(enquiry_id);
      }
      navigate('/bookings/new', { replace: true, state: null });
    }
  }, [location.state, loadQuotationsForEnquiry, loadReference, navigate]);

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const updateTraveller = (index, field, value) => setForm((current) => ({ ...current, travellers: current.travellers.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item) }));
  const updateTripDetail = (field, index, key, value) => setForm((current) => ({
    ...current,
    [field]: current[field].map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item),
  }));
  const addTripDetail = (field, template) => setForm((current) => ({ ...current, [field]: [...current[field], { ...template }] }));
  const removeTripDetail = (field, index) => setForm((current) => ({ ...current, [field]: current[field].filter((_, itemIndex) => itemIndex !== index) }));
  const openCreate = () => {
    createSubmitRequested.current = false;
    setForm(defaultForm);
    setCustomerSource('CUSTOMER');
    setTripSelection('PACKAGE');
    setCreateStep(1);
    navigate('/bookings/new');
  };
  const closeCreate = () => {
    createSubmitRequested.current = false;
    setForm(defaultForm);
    setCustomerSource('CUSTOMER');
    setTripSelection('PACKAGE');
    setCreateStep(1);
    navigate('/bookings');
  };

  const recordLabel = (record, field) => field === 'customer_id'
    ? [record.name || record.full_name || record.customer_name, record.mobile || record.email].filter(Boolean).join(' - ') || 'Unnamed customer'
    : field === 'enquiry_id'
      ? [record.enquiry_code, record.enquirer_name || record.name || record.customer_name, record.enquirer_phone || record.phone, record.email].filter(Boolean).join(' - ') || 'Unnamed enquiry'
      : field === 'quotation_id'
        ? [
            record.quotation_code || 'Quotation',
            record.tour_name,
            record.status,
            record.total_amount != null ? `₹${Number(record.total_amount).toLocaleString('en-IN')}` : null,
            record.travel_date ? new Date(record.travel_date).toLocaleDateString() : null,
          ].filter(Boolean).join(' - ')
      : field === 'destination_id'
        ? [record.name || record.title, record.country].filter(Boolean).join(' - ') || 'Unnamed destination'
        : field === 'package_id'
        ? [record.name || record.title || record.package_name, record.code || record.package_code].filter(Boolean).join(' - ') || 'Unnamed package'
        : field === 'sales_account_id'
          ? [[record.first_name, record.last_name].filter(Boolean).join(' ') || record.name || record.full_name, record.email].filter(Boolean).join(' - ') || 'Unnamed staff member'
          : [record.code, record.customer_code, record.enquiry_code, record.quotation_code, record.name, record.title, record.package_name, record.customer_name, record.full_name, record.departure_date || record.date, record.email].filter(Boolean).join(' - ') || 'Unnamed record';

  const optionFor = (field) => (references[field] || []).map((record) => ({ value: record.id, label: recordLabel(record, field), raw: record }));

  const normalizeDateValue = (value) => {
    if (!value) return '';
    if (typeof value === 'string') return value.slice(0, 10);
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
    if (typeof value === 'object') {
      const candidate = value.date || value.departure_date || value.return_date || value.start_date || value.end_date || value.travel_date;
      return candidate ? normalizeDateValue(candidate) : '';
    }
    return String(value).slice(0, 10);
  };

  const chooseReference = async (field, option) => {
    updateForm(field, option?.value || '');
    if (field === 'customer_id') {
      updateForm('enquiry_id', '');
      updateForm('quotation_id', '');
      if (option?.raw) {
        const raw = option.raw;
        setForm((current) => ({
          ...current,
          customer_id: raw.id || '',
          travellers: current.travellers.map((traveller, index) => index === 0 ? {
            ...traveller,
            full_name: raw.name || raw.full_name || traveller.full_name || '',
            mobile: raw.mobile || raw.phone || traveller.mobile || '',
            email: raw.email || traveller.email || '',
            is_primary: true,
          } : traveller),
        }));
      }
    }
    if (field === 'enquiry_id') {
      const enquiry = option?.raw || {};
      const enquiryId = option?.value || '';
      const linkedCustomerId = enquiry.customer_id || enquiry.customer?.id || '';
      const hasPackage = Boolean(enquiry.package_id);
      const enquirySource = bookingSourceOptions.some((source) => source.value === enquiry.channel) ? enquiry.channel : 'OFFLINE';
      updateForm('customer_id', linkedCustomerId);
      updateForm('quotation_id', '');
      setTripSelection(hasPackage ? 'PACKAGE' : 'DESTINATION');
      setForm((current) => ({
        ...current,
        customer_id: linkedCustomerId,
        quotation_id: '',
        destination_id: hasPackage ? '' : enquiry.destination_id || '',
        package_id: enquiry.package_id || '',
        variant_id: hasPackage ? enquiry.variant_id || '' : '',
        departure_id: enquiry.departure_id || enquiry.departure?.id || '',
        departure_date: normalizeDateValue(enquiry.departure_date || enquiry.travel_date || enquiry.departure?.departure_date || ''),
        return_date: normalizeDateValue(enquiry.return_date || enquiry.departure?.return_date || ''),
        adult_count: String(enquiry.adult_count ?? 1),
        child_count: String(enquiry.child_count ?? 0),
        senior_count: String(enquiry.senior_count ?? 0),
        source: enquirySource,
        special_notes: enquiry.special_requirements || enquiry.message || '',
        travellers: [{ ...current.travellers[0], full_name: enquiry.enquirer_name || '', mobile: enquiry.enquirer_phone || '', email: enquiry.enquirer_email || '', is_primary: Boolean(enquiry.enquirer_name || enquiry.enquirer_phone || enquiry.enquirer_email) }, ...current.travellers.slice(1)],
      }));

      // Filter quotations by chosen enquiry ID
      if (enquiryId) {
        await loadQuotationsForEnquiry(enquiryId);
      } else {
        setReferences((current) => ({ ...current, quotation_id: [] }));
      }

      if (hasPackage) {
        await loadReference('package_id');
        try {
          const response = await apiCall(`/api/v1/admin/tour-packages/${encodeURIComponent(enquiry.package_id)}/variants?page=1&page_size=100`, 'GET');
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to load variants for enquiry package');
          setReferences((current) => ({ ...current, variant_id: Array.isArray(payload?.data) ? payload.data : [], departure_id: [] }));

          if (enquiry.variant_id) {
            let detailResponse = await apiCall(`/api/v1/admin/tour-packages/${encodeURIComponent(enquiry.package_id)}/variants/${encodeURIComponent(enquiry.variant_id)}`, 'GET');
            if (detailResponse.status === 404) {
              detailResponse = await apiCall(`/api/v1/admin/tour-details/${encodeURIComponent(enquiry.variant_id)}`, 'GET');
            }
            const detailPayload = await detailResponse.json().catch(() => ({}));
            if (!detailResponse.ok) throw new Error(detailPayload?.message || detailPayload?.detail || 'Unable to load departure dates for enquiry variant');

            const departureDates = Array.isArray(detailPayload?.data?.departure_dates) ? detailPayload.data.departure_dates : [];
            setReferences((current) => ({ ...current, departure_id: departureDates }));
            const variantPrice = getPerPersonSellingPrice(detailPayload?.data) ?? getPerPersonSellingPrice(
              (Array.isArray(payload?.data) ? payload.data : []).find((variant) => String(variant.id) === String(enquiry.variant_id))
            );
            if (variantPrice != null) {
              setForm((current) => ({
                ...current,
                total_selling_price: String(calculateTotalSellingPrice(variantPrice, current)),
              }));
            }

            const enquiryDepartureDate = normalizeDateValue(enquiry.departure_date || enquiry.travel_date || enquiry.departure?.departure_date || '');
            const selectedDeparture = departureDates.find((departure) => (
              (enquiry.departure_id && String(departure.id) === String(enquiry.departure_id))
              || (enquiryDepartureDate && normalizeDateValue(departure.departure_date || departure.date || departure.start_date || departure.travel_date || '') === enquiryDepartureDate)
            ));
            if (selectedDeparture) {
              setForm((current) => ({
                ...current,
                departure_id: selectedDeparture.id || current.departure_id,
                departure_date: normalizeDateValue(selectedDeparture.departure_date || selectedDeparture.date || selectedDeparture.start_date || selectedDeparture.travel_date || '') || current.departure_date,
                return_date: normalizeDateValue(selectedDeparture.return_date || selectedDeparture.end_date || selectedDeparture.to_date || '') || current.return_date,
              }));
            }
          }
        } catch (error) {
          handleApiError(error, 'Unable to load enquiry package dates');
          setReferences((current) => ({ ...current, variant_id: [], departure_id: [] }));
        }
      } else {
        setReferences((current) => ({ ...current, variant_id: [], departure_id: [] }));
        if (enquiry.destination_id) await loadReference('destination_id');
      }
    }
    if (field === 'quotation_id') {
      const quotation = option?.raw || {};
      if (option?.value) {
        setForm((current) => ({
          ...current,
          quotation_id: option.value,
          customer_id: quotation.customer_id || current.customer_id,
          package_id: quotation.package_id || current.package_id,
          variant_id: quotation.variant_id || current.variant_id,
          destination_id: quotation.destination_id || current.destination_id,
          departure_date: quotation.travel_date ? String(quotation.travel_date).slice(0, 10) : current.departure_date,
          return_date: quotation.return_date ? String(quotation.return_date).slice(0, 10) : current.return_date,
          total_selling_price: quotation.total_amount ? String(quotation.total_amount) : current.total_selling_price,
        }));
        if (quotation.package_id) {
          setTripSelection('PACKAGE');
          await loadReference('package_id');
          try {
            const response = await apiCall(`/api/v1/admin/tour-packages/${encodeURIComponent(quotation.package_id)}/variants?page=1&page_size=100`, 'GET');
            const payload = await response.json().catch(() => ({}));
            setReferences((current) => ({ ...current, variant_id: response.ok && Array.isArray(payload?.data) ? payload.data : [], departure_id: [] }));
          } catch {
            setReferences((current) => ({ ...current, variant_id: [], departure_id: [] }));
          }
        } else if (quotation.destination_id) {
          setTripSelection('DESTINATION');
          await loadReference('destination_id');
        }
      } else {
        updateForm('quotation_id', '');
      }
    }
    if (field === 'destination_id') {
      updateForm('package_id', '');
      updateForm('variant_id', '');
      updateForm('departure_id', '');
      updateForm('departure_date', '');
      updateForm('return_date', '');
    }
    if (field === 'package_id') {
      updateForm('variant_id', '');
      updateForm('departure_id', '');
      updateForm('departure_date', '');
      updateForm('return_date', '');
      if (!option?.value) { setReferences((current) => ({ ...current, variant_id: [], departure_id: [] })); return; }
      try {
        const response = await apiCall(`/api/v1/admin/tour-packages/${encodeURIComponent(option.value)}/variants?page=1&page_size=100`, 'GET');
        const payload = await response.json().catch(() => ({}));
        setReferences((current) => ({ ...current, variant_id: response.ok && Array.isArray(payload?.data) ? payload.data : [], departure_id: [] }));
      } catch { setReferences((current) => ({ ...current, variant_id: [], departure_id: [] })); }
    }
    if (field === 'variant_id') {
      updateForm('departure_id', '');
      updateForm('departure_date', '');
      updateForm('return_date', '');
      if (!option?.value || !form.package_id) { setReferences((current) => ({ ...current, departure_id: [] })); return; }
      try {
        let response = await apiCall(`/api/v1/admin/tour-packages/${encodeURIComponent(form.package_id)}/variants/${encodeURIComponent(option.value)}`, 'GET');
        if (response.status === 404) response = await apiCall(`/api/v1/admin/tour-details/${encodeURIComponent(option.value)}`, 'GET');
        const payload = await response.json().catch(() => ({}));
        const details = payload?.data || option.raw || {};
        const variantPrice = getPerPersonSellingPrice(details) ?? getPerPersonSellingPrice(option.raw);
        if (variantPrice != null) {
          setForm((current) => ({
            ...current,
            total_selling_price: String(calculateTotalSellingPrice(variantPrice, current)),
          }));
        }
        const departureOptions = Array.isArray(details.departure_dates) ? details.departure_dates : [];
        setReferences((current) => ({ ...current, departure_id: departureOptions }));
        if (departureOptions.length > 0) {
          const firstDeparture = departureOptions[0] || {};
          const defaultDepartureDate = normalizeDateValue(firstDeparture.departure_date || firstDeparture.date || firstDeparture.start_date || firstDeparture.travel_date || '');
          const defaultReturnDate = normalizeDateValue(firstDeparture.return_date || firstDeparture.end_date || firstDeparture.to_date || '');
          setForm((current) => ({
            ...current,
            departure_date: defaultDepartureDate || current.departure_date,
            return_date: defaultReturnDate || current.return_date,
          }));
        }
      } catch { setReferences((current) => ({ ...current, departure_id: [] })); }
    }
    if (field === 'departure_id') {
      if (!option?.value) {
        updateForm('departure_id', '');
        updateForm('departure_date', '');
        updateForm('return_date', '');
        return;
      }

      const departure = option.raw || {};
      const departureDate = normalizeDateValue(departure.departure_date || departure.date || departure.start_date || departure.travel_date || '');
      const returnDate = normalizeDateValue(departure.return_date || departure.end_date || departure.to_date || '');

      setForm((current) => ({
        ...current,
        departure_id: option.value,
        departure_date: departureDate || current.departure_date,
        return_date: returnDate || current.return_date,
      }));
    }
  };

  const referenceField = (label, fieldName, placeholder) => {
    const options = optionFor(fieldName);
    const selected = options.find((option) => option.value === form[fieldName]) || null;
    const isQuotationField = fieldName === 'quotation_id';
    const isQuotationDisabled = isQuotationField && !form.enquiry_id;
    const previewKeys = fieldName === 'enquiry_id'
      ? ['enquirer_name', 'name', 'customer_name', 'enquiry_code', 'email', 'enquirer_email', 'mobile', 'enquirer_phone', 'status']
      : fieldName === 'quotation_id'
        ? ['quotation_code', 'tour_name', 'status', 'total_amount', 'travel_date', 'return_date']
      : fieldName === 'destination_id'
        ? ['name', 'title', 'country', 'description', 'status']
      : fieldName === 'package_id'
        ? ['name', 'title', 'package_name', 'code', 'package_code', 'description', 'destination', 'status']
        : fieldName === 'sales_account_id'
          ? ['first_name', 'last_name', 'name', 'full_name', 'email', 'phone', 'mobile', 'role', 'status']
          : ['name', 'full_name', 'customer_name', 'email', 'mobile', 'phone', 'status', 'departure_date', 'date'];
    return (
      <div className="border-b border-border pb-5 last:border-b-0">
        <label className="mb-1.5 block text-sm font-medium text-content-muted">
          {label}
          {isQuotationField && form.enquiry_id && (
            <span className="ml-2 text-xs font-normal text-primary">
              (Filtered by chosen enquiry)
            </span>
          )}
        </label>
        <SelectField
          options={options}
          value={selected}
          isDisabled={isQuotationDisabled}
          onMenuOpen={() => loadReference(fieldName)}
          onChange={(option) => chooseReference(fieldName, option)}
          isSearchable
          isClearable
          isLoading={Boolean(referencesLoading[fieldName])}
          placeholder={isQuotationDisabled ? 'Select an enquiry first to choose quotation' : placeholder}
          noOptionsMessage={() => {
            if (isQuotationField) {
              if (!form.enquiry_id) return 'Please select an enquiry first';
              if (referencesLoading.quotation_id) return 'Loading quotations...';
              return 'No quotations found for this enquiry';
            }
            return referencesLoading[fieldName] ? 'Loading records...' : 'No records available';
          }}
        />
        <p className="mt-1.5 text-xs text-content-subtle">
          {isQuotationField && !form.enquiry_id
            ? 'Select an enquiry above to view and link its quotations.'
            : isQuotationField && form.enquiry_id
            ? (selected ? `Selected quotation: ${selected.label}` : `${options.length} quotation${options.length === 1 ? '' : 's'} available for this enquiry`)
            : (selected ? `Selected: ${selected.label}` : 'Click to load and search by name, code, or email')}
        </p>
        {selected?.raw && (
          <div className="mt-3 rounded-xl border border-primary bg-primary-soft/60 p-4 text-xs text-primary">
            <strong className="text-sm">
              Selected {fieldName === 'enquiry_id' ? 'enquiry' : fieldName === 'package_id' ? 'package' : fieldName === 'quotation_id' ? 'quotation' : 'record'}
            </strong>
            <div className="mt-2 grid gap-x-5 gap-y-1 sm:grid-cols-2">
              {previewKeys.map((key) => selected.raw[key] != null && selected.raw[key] !== '' ? (
                <span key={key}>
                  <b>{key.replaceAll('_', ' ')}:</b> {String(selected.raw[key])}
                </span>
              ) : null)}
            </div>
          </div>
        )}
      </div>
    );
  };

  const field = (label, key, type = 'text') => (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-content-muted">{label}</label>
      <input
        type="text"
        inputMode={type === 'number' ? 'decimal' : undefined}
        value={form[key]}
        onChange={(event) => {
          const value = type === 'number' ? sanitizeNumericInput(event.target.value) : event.target.value;
          const travellerCountFields = ['adult_count', 'child_count', 'senior_count'];
          if (travellerCountFields.includes(key)) {
            const variant = (references.variant_id || []).find((item) => String(item.id) === String(form.variant_id));
            const price = getPerPersonSellingPrice(variant);
            setForm((current) => {
              const next = { ...current, [key]: value };
              if (price != null) next.total_selling_price = String(calculateTotalSellingPrice(price, next));
              return next;
            });
            return;
          }
          updateForm(key, value);
        }}
        className={inputClass}
      />
    </div>
  );

  const travellerField = (index, key, value) => (
    <div key={key}>
      <label
        htmlFor={key === 'mobile' || (key !== 'gender' && key !== 'date_of_birth') ? `traveller-${index}-${key}` : undefined}
        className="mb-1.5 block text-sm font-medium capitalize text-content-muted"
      >
        {key.replaceAll('_', ' ')}
      </label>
      {key === 'gender' ? (
        <SelectField
          options={genderOptions}
          value={genderOptions.find((option) => option.value === value) || null}
          onChange={(option) => updateTraveller(index, key, option?.value || '')}
          isSearchable={false}
          isClearable
          placeholder="Select gender"
        />
      ) : key === 'date_of_birth' ? (
        <CustomDatePicker
          value={value}
          onChange={(date) => updateTraveller(index, key, date)}
          includeTime={false}
          placeholder="Select date of birth"
        />
      ) : key === 'mobile' ? (
        <PhoneInput
          id={`traveller-${index}-${key}`}
          label="Traveller mobile"
          value={value}
          onChange={(nextValue) => updateTraveller(index, key, nextValue)}
        />
      ) : (
        <input
          id={`traveller-${index}-${key}`}
          type={key === 'email' ? 'email' : 'text'}
          value={value}
          onChange={(event) => updateTraveller(index, key, event.target.value)}
          className={inputClass}
        />
      )}
    </div>
  );

  const saveBooking = async (event) => {
    event.preventDefault();
    if (!createSubmitRequested.current) return;
    createSubmitRequested.current = false;

    if (customerSource === 'ENQUIRY' && !form.enquiry_id) {
      toast.error('Select an enquiry first');
      setCreateStep(1);
      return;
    }
    if (!form.customer_id && !form.travellers.some((traveller) => traveller.full_name.trim())) {
      toast.error('Select a customer or add a named traveller');
      setCreateStep(4);
      return;
    }
    const invalidHotel = form.hotels.find((hotel) => !hotel.hotel_name.trim() || !hotel.check_in || !hotel.check_out || Number(hotel.nights) < 1 || Number(hotel.room_count) < 1);
    const invalidVehicle = form.vehicles.find((vehicle) => !vehicle.vehicle_name.trim() || !vehicle.start_date || !vehicle.end_date || Number(vehicle.rental_minutes) < 1 || Number(vehicle.quantity) < 1);
    if (invalidHotel || invalidVehicle) {
      toast.error('Complete or remove every hotel and vehicle row before creating the booking.');
      setCreateStep(2);
      return;
    }

    setSaving(true);
    try {
      // Aligns strictly with ADMIN_BOOKINGS_API.md Section 4.1 OfflineBookingCreate
      const payload = {
        customer_id: form.customer_id || null,
        enquiry_id: form.enquiry_id || null,
        quotation_id: form.quotation_id || null,
        tour_offer_id: null,
        destination_id: tripSelection === 'DESTINATION' ? form.destination_id || null : null,
        package_id: tripSelection === 'PACKAGE' ? form.package_id || null : null,
        variant_id: tripSelection === 'PACKAGE' ? form.variant_id || null : null,
        departure_id: tripSelection === 'PACKAGE' ? form.departure_id || null : null,
        departure_date: form.departure_date ? form.departure_date.slice(0, 10) : null,
        return_date: form.return_date ? form.return_date.slice(0, 10) : null,
        adult_count: Number(form.adult_count) || 0,
        child_count: Number(form.child_count) || 0,
        senior_count: Number(form.senior_count) || 0,
        total_selling_price: Number(form.total_selling_price) || 0,
        advance_received: Number(form.advance_received) || 0,
        payment_mode: form.payment_mode,
        sales_account_id: form.sales_account_id || null,
        source: form.source,
        special_notes: form.special_notes,
        travellers: form.travellers
          .filter((traveller) => traveller.full_name.trim())
          .map((traveller) => ({
            full_name: traveller.full_name.trim(),
            gender: traveller.gender || null,
            date_of_birth: traveller.date_of_birth ? traveller.date_of_birth.slice(0, 10) : null,
            mobile: traveller.mobile || null,
            email: traveller.email || null,
            relationship_to_customer: traveller.relationship_to_customer || null,
            is_primary: Boolean(traveller.is_primary),
          })),
        items: [
          ...form.hotels.map((hotel) => ({
            item_type: 'hotel',
            name: hotel.hotel_name.trim(),
            quantity: Number(hotel.room_count) || 1,
            unit_price: Number(hotel.cost_per_room) || 0,
            total_price: (Number(hotel.room_count) || 1) * (Number(hotel.cost_per_room) || 0),
          })),
          ...form.vehicles.map((vehicle) => ({
            item_type: 'transport',
            name: vehicle.vehicle_name.trim(),
            quantity: Number(vehicle.quantity) || 1,
            unit_price: Number(vehicle.cost_per_vehicle) || 0,
            total_price: (Number(vehicle.quantity) || 1) * (Number(vehicle.cost_per_vehicle) || 0),
          })),
        ],
        hotels: form.hotels.map(({ cost_per_room, ...hotel }) => ({
          ...hotel,
          hotel_id: hotel.hotel_id || null,
          check_in: new Date(hotel.check_in).toISOString(),
          check_out: new Date(hotel.check_out).toISOString(),
          nights: Number(hotel.nights),
          room_count: Number(hotel.room_count),
          room_type: hotel.room_type || null,
        })),
        vehicles: form.vehicles.map(({ cost_per_vehicle, ...vehicle }) => ({
          ...vehicle,
          vehicle_id: vehicle.vehicle_id || null,
          start_date: new Date(vehicle.start_date).toISOString(),
          end_date: new Date(vehicle.end_date).toISOString(),
          vehicle_type: vehicle.vehicle_type || null,
          rental_minutes: Number(vehicle.rental_minutes),
          quantity: Number(vehicle.quantity),
        })),
        itinerary: [],
      };

      const response = await apiCall('/api/v1/admin/bookings', 'POST', payload);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to create booking');
      toast.success(result?.message || 'Booking created successfully');
      closeCreate();
      if (result?.data?.id) navigate(`/bookings/${result.data.id}`);
    } catch (error) {
      handleApiError(error, 'Unable to create booking');
    } finally {
      setSaving(false);
    }
  };

  const deleteBooking = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${deleteTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to delete booking');
      toast.success(result?.message || 'Booking deleted successfully');
      setDeleteTarget(null);
      await loadBookings(page, limit);
    } catch (error) {
      handleApiError(error, 'Unable to delete booking');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {!isCreatePage && (
        <>
      {/* Top Header */}
      <div className="flex flex-col gap-3 px-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-content">Bookings</h1>
          <p className="mt-1 text-sm text-content-subtle">Manage reservations, payments, travellers, and trip details.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/bookings/calendar"
            aria-label="Booking calendar"
            title="Booking calendar"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface p-3 text-sm font-semibold text-content-muted sm:px-3"
          >
            <CalendarDays className="h-4 w-4" />
            <span className="hidden sm:inline">Calendar</span>
          </Link>
          <button
            type="button"
            aria-label="Refresh bookings"
            title="Refresh bookings"
            onClick={() => loadBookings(page, limit)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface p-3 text-sm font-semibold text-content-muted sm:px-3"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            aria-label="New booking"
            title="New booking"
            onClick={openCreate}
            className="page-primary-action"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New booking</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex items-center justify-start gap-2">
        <div className="relative min-w-0 w-full max-w-2xl flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" />
          <input
            type="text"
            placeholder="Search code, customer, email, phone..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            className="w-full max-w-2xl rounded-xl border border-border bg-surface pl-9 pr-3 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-content-muted"
          />
        </div>

        <button
          type="button"
          onClick={() => setIsFilterOpen(true)}
          className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold transition sm:px-4 ${statusFilter || sourceFilter ? 'border border-primary bg-primary-soft text-primary' : 'border border-border bg-surface text-content-muted hover:bg-surface-muted'}`}
        >
          <Filter className="h-4 w-4" />
          <span className="hidden sm:inline">Filter</span>
          {(statusFilter || sourceFilter) && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">
              {[statusFilter, sourceFilter].filter(Boolean).length}
            </span>
          )}
        </button>

        {(statusFilter || sourceFilter || searchQuery) && (
          <button
            type="button"
            onClick={() => { setStatusFilter(''); setSourceFilter(''); setSearchQuery(''); setPage(1); }}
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

      {/* Filter Modal */}
      <Modal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter Bookings"
        icon={Filter}
        size="sm"
        footer={(
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={() => { setStatusFilter(''); setSourceFilter(''); setPage(1); setIsFilterOpen(false); }}
              className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-content-muted hover:bg-surface-muted"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => { setPage(1); setIsFilterOpen(false); }}
              className="flex-1 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover"
            >
              Apply filters
            </button>
          </div>
        )}
      >
        <div className="space-y-5 p-1">
          <div>
            <label className="mb-2 block text-sm font-medium text-content-muted">Status</label>
            <SelectField
              options={[
                { value: '', label: 'All statuses' },
                ...bookingStatuses.map((status) => ({ value: status, label: status.replaceAll('_', ' ') })),
              ]}
              value={[
                { value: '', label: 'All statuses' },
                ...bookingStatuses.map((status) => ({ value: status, label: status.replaceAll('_', ' ') })),
              ].find(option => option.value === statusFilter) || null}
              onChange={option => setStatusFilter(option?.value || '')}
              isSearchable={false}
              menuPlacement="auto"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-content-muted">Source</label>
            <SelectField
              options={[
                { value: '', label: 'All sources' },
                ...bookingSources.map((source) => ({ value: source, label: source.replaceAll('_', ' ') })),
              ]}
              value={[
                { value: '', label: 'All sources' },
                ...bookingSources.map((source) => ({ value: source, label: source.replaceAll('_', ' ') })),
              ].find(option => option.value === sourceFilter) || null}
              onChange={option => setSourceFilter(option?.value || '')}
              isSearchable={false}
              menuPlacement="auto"
            />
          </div>
        </div>
      </Modal>

      {/* Table Section */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-content-subtle">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center text-sm text-content-subtle">No bookings found matching filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <ManagementTable>
              <table className="min-w-full text-left text-sm">
                <thead className="bg-surface-muted text-xs uppercase tracking-wide text-content-muted">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Destination / Package</th>
                    <th className="px-4 py-3">Departure Date</th>
                    <th className="px-4 py-3">Financials</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bookings.map((booking) => (
                    <tr key={booking.id} className="hover:bg-surface-muted">
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/bookings/${booking.id}`)}
                          className="text-left font-semibold text-primary hover:underline"
                        >
                          {booking.booking_code || 'Booking'}
                        </button>
                        <div className="text-xs text-content-subtle">{booking.booking_type || 'OFFLINE'} · {booking.source || 'OFFLINE'}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-content">
                          {booking.customer?.name || booking.customer_name || 'No customer'}
                        </div>
                        <div className="text-xs text-content-subtle">
                          {booking.customer?.mobile || booking.customer?.email || ''}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-content">
                          {booking.package?.name || booking.destination_name || '—'}
                        </div>
                        {booking.variant?.name && (
                          <div className="text-xs text-content-subtle">{booking.variant.name}</div>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-content-muted">{booking.departure_date ? new Date(booking.departure_date).toLocaleDateString() : 'Not set'}</div>
                        {booking.return_date && (
                          <div className="text-xs text-content-subtle">Return: {new Date(booking.return_date).toLocaleDateString()}</div>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-semibold text-content">
                          &#8377;{Number(booking.total_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-xs text-success">
                          Paid: &#8377;{Number(booking.paid_amount || 0).toLocaleString('en-IN')}
                        </div>
                        {Number(booking.due_amount) > 0 && (
                          <div className="text-xs text-danger">
                            Due: &#8377;{Number(booking.due_amount || 0).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${statusClasses[booking.status] || 'bg-surface-muted text-content-muted'}`}>
                          {booking.status ? booking.status.replaceAll('_', ' ') : 'TENTATIVE'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <ActionMenu
                          actions={[
                            { label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => navigate(`/bookings/${booking.id}`) },
                            { label: 'Delete booking', icon: <Trash2 className="h-4 w-4" />, onClick: () => setDeleteTarget(booking), className: 'text-danger hover:text-danger' },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ManagementTable>
          </div>
        )}
      </div>

      <Pagination
        currentPage={page}
        totalItems={totalItems}
        itemsPerPage={limit}
        onPageChange={setPage}
        onItemsPerPageChange={(value) => { setLimit(value); setPage(1); }}
      />
        </>
      )}

      {isCreatePage && <ManagementWizardPage
        title="New Offline Booking"
        description="Create a booking in a few guided steps."
        icon={FileText}
        closeLabel="Back to bookings"
        steps={steps}
        currentStep={createStep}
        onStepChange={setCreateStep}
        onClose={() => !saving && closeCreate()}
        footer={(
          <div className="flex w-full items-center justify-between gap-3">
            <span className="text-xs text-content-subtle">Step {createStep} of {steps.length}</span>
            <div className="flex gap-2">
              {createStep > 1 && (
                <button
                  type="button"
                  onClick={() => setCreateStep((current) => current - 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong px-4 py-3 text-sm font-semibold hover:bg-surface-muted"
                >
                  <ArrowLeft className="h-4 w-4" />Back
                </button>
              )}
              {createStep < steps.length ? (
                <button
                  type="button"
                  onClick={() => setCreateStep((current) => current + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover"
                >
                  Continue<ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  form="booking-create-form"
                  onClick={() => { createSubmitRequested.current = true; }}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse hover:bg-primary-hover"
                >
                  {saving ? 'Creating...' : <><Check className="h-4 w-4" />Create booking</>}
                </button>
              )}
            </div>
          </div>
        )}
      >
        <form
          id="booking-create-form"
          onSubmit={saveBooking}
          onKeyDown={(event) => { if (event.key === 'Enter' && event.target.tagName !== 'TEXTAREA') event.preventDefault(); }}
          className="space-y-5 p-1"
        >
          {createStep === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold">Booking references</h3>
                <p className="text-sm text-content-subtle">Choose the customer source and trip inventory for this booking.</p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Booking for</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setCustomerSource('CUSTOMER'); setForm((current) => ({ ...current, enquiry_id: '', quotation_id: '' })); setReferences((current) => ({ ...current, quotation_id: [] })); }}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${customerSource === 'CUSTOMER' ? 'bg-primary text-inverse' : 'border border-border-strong text-content-muted'}`}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCustomerSource('ENQUIRY'); setForm((current) => ({ ...current, customer_id: '', quotation_id: '' })); setReferences((current) => ({ ...current, quotation_id: [] })); }}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${customerSource === 'ENQUIRY' ? 'bg-primary text-inverse' : 'border border-border-strong text-content-muted'}`}
                  >
                    Enquiry / Quotation
                  </button>
                </div>
              </div>

              <div className="grid gap-4 grid-cols-1">
                {customerSource === 'CUSTOMER' ? (
                  referenceField('Customer', 'customer_id', 'Search customer')
                ) : (
                  <>
                    {referenceField('Enquiry', 'enquiry_id', 'Search enquiry')}
                    {referenceField(
                      'Quotation',
                      'quotation_id',
                      form.enquiry_id ? 'Search quotation for this enquiry' : 'Select an enquiry first to choose quotation'
                    )}
                  </>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Trip type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setTripSelection('DESTINATION'); setForm((current) => ({ ...current, destination_id: '', package_id: '', variant_id: '', departure_id: '' })); }}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${tripSelection === 'DESTINATION' ? 'bg-primary text-inverse' : 'border border-border-strong text-content-muted'}`}
                  >
                    Destination Only
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTripSelection('PACKAGE'); setForm((current) => ({ ...current, destination_id: '', package_id: '', variant_id: '', departure_id: '' })); setReferences((current) => ({ ...current, variant_id: [], departure_id: [] })); }}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${tripSelection === 'PACKAGE' ? 'bg-primary text-inverse' : 'border border-border-strong text-content-muted'}`}
                  >
                    Package & Variant
                  </button>
                </div>
              </div>

              <div className="grid gap-4 grid-cols-1">
                {tripSelection === 'DESTINATION' ? (
                  referenceField('Destination', 'destination_id', 'Search destination')
                ) : (
                  <>
                    {referenceField('Package', 'package_id', 'Search package')}
                    {form.package_id && referenceField('Variant', 'variant_id', 'Search variant')}
                    {form.variant_id && referenceField('Departure Date (Optional)', 'departure_id', 'Search scheduled departure')}
                  </>
                )}
              </div>

              {referenceField('Sales / Responsible Staff', 'sales_account_id', 'Search staff account')}
            </div>
          )}

          {createStep === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold">Trip dates & Passenger counts</h3>
                <p className="text-sm text-content-subtle">Provide the departure date, return date, and number of travellers.</p>
              </div>

              {(() => {
                const datesLocked = tripSelection === 'PACKAGE' && Boolean(form.departure_id);
                return (
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">Departure Date</label>
                      <CustomDatePicker
                        value={form.departure_date}
                        includeTime={false}
                        onChange={(value) => updateForm('departure_date', value)}
                        placeholder={datesLocked ? 'Departure locked' : 'Select departure date'}
                        disabled={datesLocked}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">Return Date</label>
                      <CustomDatePicker
                        value={form.return_date}
                        includeTime={false}
                        onChange={(value) => updateForm('return_date', value)}
                        placeholder={datesLocked ? 'Return locked' : 'Select return date'}
                        disabled={datesLocked}
                      />
                    </div>
                  </div>
                );
              })()}

              <div className="grid gap-4 md:grid-cols-3">
                {field('Adults (Age 12+)', 'adult_count', 'number')}
                {field('Children (Age 2-11)', 'child_count', 'number')}
                {field('Seniors (Age 60+)', 'senior_count', 'number')}
              </div>

              <section className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><h4 className="font-semibold">Hotels</h4><p className="text-xs text-content-subtle">Optional accommodation details for this booking.</p></div>
                  <button type="button" onClick={() => addTripDetail('hotels', emptyHotel)} className="text-sm font-semibold text-primary">Add hotel</button>
                </div>
                {form.hotels.map((hotel, index) => (
                  <div key={`booking-hotel-${index}`} className="grid gap-3 rounded-lg bg-surface-muted p-3 md:grid-cols-2">
                    <div><label className="mb-1 block text-xs font-medium">Hotel reference</label><SelectField options={optionFor('hotel_id')} isLoading={Boolean(referencesLoading.hotel_id)} isSearchable isClearable value={optionFor('hotel_id').find((option) => option.value === hotel.hotel_id) || null} onMenuOpen={() => loadReference('hotel_id')} onChange={(option) => { updateTripDetail('hotels', index, 'hotel_id', option?.value || ''); updateTripDetail('hotels', index, 'hotel_name', option?.raw?.name || ''); }} placeholder="Select hotel or enter a name below" /></div>
                    <div><label className="mb-1 block text-xs font-medium">Hotel name *</label><input value={hotel.hotel_name} onChange={(event) => updateTripDetail('hotels', index, 'hotel_name', event.target.value)} className={inputClass} /></div>
                    {['check_in', 'check_out'].map((key) => <div key={key}><label className="mb-1 block text-xs font-medium">{key === 'check_in' ? 'Check in' : 'Check out'} *</label><CustomDatePicker value={hotel[key]} includeTime onChange={(value) => updateTripDetail('hotels', index, key, value)} /></div>)}
                    <div><label className="mb-1 block text-xs font-medium">Nights *</label><input type="text" inputMode="numeric" value={hotel.nights} onChange={(event) => updateTripDetail('hotels', index, 'nights', sanitizeNumericInput(event.target.value))} className={inputClass} /></div>
                    <div><label className="mb-1 block text-xs font-medium">Rooms *</label><input type="text" inputMode="numeric" value={hotel.room_count} onChange={(event) => updateTripDetail('hotels', index, 'room_count', sanitizeNumericInput(event.target.value))} className={inputClass} /></div>
                    <div><label className="mb-1 block text-xs font-medium">Cost per room (₹)</label><input type="text" inputMode="decimal" value={hotel.cost_per_room} onChange={(event) => updateTripDetail('hotels', index, 'cost_per_room', sanitizeNumericInput(event.target.value))} className={inputClass} /></div>
                    <div><label className="mb-1 block text-xs font-medium">Room type</label><SelectField options={roomTypeOptions} value={roomTypeOptions.find((option) => option.value === hotel.room_type) || null} onChange={(option) => updateTripDetail('hotels', index, 'room_type', option?.value || '')} isSearchable={false} isClearable /></div>
                    <button type="button" onClick={() => removeTripDetail('hotels', index)} className="justify-self-start text-sm font-medium text-danger">Remove hotel</button>
                  </div>
                ))}
              </section>

              <section className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><h4 className="font-semibold">Vehicles</h4><p className="text-xs text-content-subtle">Optional transport details for this booking.</p></div>
                  <button type="button" onClick={() => addTripDetail('vehicles', emptyVehicle)} className="text-sm font-semibold text-primary">Add vehicle</button>
                </div>
                {form.vehicles.map((vehicle, index) => (
                  <div key={`booking-vehicle-${index}`} className="grid gap-3 rounded-lg bg-surface-muted p-3 md:grid-cols-2">
                    <div><label className="mb-1 block text-xs font-medium">Vehicle reference</label><SelectField options={optionFor('vehicle_id')} isLoading={Boolean(referencesLoading.vehicle_id)} isSearchable isClearable value={optionFor('vehicle_id').find((option) => option.value === vehicle.vehicle_id) || null} onMenuOpen={() => loadReference('vehicle_id')} onChange={(option) => { updateTripDetail('vehicles', index, 'vehicle_id', option?.value || ''); updateTripDetail('vehicles', index, 'vehicle_name', option?.raw?.name || ''); updateTripDetail('vehicles', index, 'vehicle_type', option?.raw?.vehicle_type || 'ANY'); }} placeholder="Select vehicle or enter a name below" /></div>
                    <div><label className="mb-1 block text-xs font-medium">Vehicle name *</label><input value={vehicle.vehicle_name} onChange={(event) => updateTripDetail('vehicles', index, 'vehicle_name', event.target.value)} className={inputClass} /></div>
                    <div><label className="mb-1 block text-xs font-medium">Vehicle type</label><SelectField options={vehicleTypeOptions} value={vehicleTypeOptions.find((option) => option.value === vehicle.vehicle_type) || null} onChange={(option) => updateTripDetail('vehicles', index, 'vehicle_type', option?.value || '')} isSearchable={false} isClearable /></div>
                    {['start_date', 'end_date'].map((key) => <div key={key}><label className="mb-1 block text-xs font-medium">{key === 'start_date' ? 'Start date' : 'End date'} *</label><CustomDatePicker value={vehicle[key]} includeTime onChange={(value) => updateTripDetail('vehicles', index, key, value)} /></div>)}
                    <div><label className="mb-1 block text-xs font-medium">Rental minutes *</label><input type="text" inputMode="numeric" value={vehicle.rental_minutes} onChange={(event) => updateTripDetail('vehicles', index, 'rental_minutes', sanitizeNumericInput(event.target.value))} className={inputClass} /></div>
                    <div><label className="mb-1 block text-xs font-medium">Quantity *</label><input type="text" inputMode="numeric" value={vehicle.quantity} onChange={(event) => updateTripDetail('vehicles', index, 'quantity', sanitizeNumericInput(event.target.value))} className={inputClass} /></div>
                    <div><label className="mb-1 block text-xs font-medium">Cost per vehicle (₹)</label><input type="text" inputMode="decimal" value={vehicle.cost_per_vehicle} onChange={(event) => updateTripDetail('vehicles', index, 'cost_per_vehicle', sanitizeNumericInput(event.target.value))} className={inputClass} /></div>
                    <button type="button" onClick={() => removeTripDetail('vehicles', index)} className="justify-self-start text-sm font-medium text-danger">Remove vehicle</button>
                  </div>
                ))}
              </section>
            </div>
          )}

          {createStep === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold">Payment & Booking Source</h3>
                <p className="text-sm text-content-subtle">Specify selling price, advance collected, payment mode, and special requirements.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {field('Total Selling Price (₹)', 'total_selling_price', 'number')}
                {field('Advance Received (₹)', 'advance_received', 'number')}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Payment Mode</label>
                  <SelectField
                    options={paymentMethodOptions}
                    value={paymentMethodOptions.find(option => option.value === form.payment_mode) || null}
                    onChange={option => updateForm('payment_mode', option?.value || '')}
                    isSearchable={false}
                    menuPlacement="auto"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">Booking Source</label>
                  <SelectField
                    options={bookingSourceOptions}
                    value={bookingSourceOptions.find(option => option.value === form.source) || null}
                    onChange={option => updateForm('source', option?.value || '')}
                    isSearchable={false}
                    menuPlacement="auto"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Special Notes & Requirements</label>
                <textarea
                  value={form.special_notes}
                  onChange={(event) => updateForm('special_notes', event.target.value)}
                  className={`${inputClass} min-h-24`}
                  placeholder="Preferences for hotels, meal plans, pickup points, etc."
                />
              </div>
            </div>
          )}

          {createStep === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold">Traveller Details</h3>
                <p className="text-sm text-content-subtle">Add the passenger list. Mark one traveller as primary.</p>
              </div>

              {form.travellers.map((traveller, index) => (
                <div key={`traveller-${index}`} className="grid gap-3 rounded-xl border border-border bg-surface-muted p-4">
                  <div className="flex items-center justify-between font-semibold text-sm">
                    <span>Traveller #{index + 1} {traveller.is_primary && <span className="ml-2 text-xs text-primary bg-primary-soft px-2 py-0.5 rounded-full">Primary</span>}</span>
                    {form.travellers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm((current) => ({ ...current, travellers: current.travellers.filter((_, itemIndex) => itemIndex !== index) }))}
                        className="text-xs text-danger hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {Object.entries(traveller).filter(([key]) => key !== 'is_primary').map(([key, value]) => travellerField(index, key, value))}
                  </div>
                  <label className="flex items-center gap-2 text-sm pt-1">
                    <input
                      type="checkbox"
                      checked={traveller.is_primary}
                      onChange={(event) => updateTraveller(index, 'is_primary', event.target.checked)}
                      className="rounded text-primary focus:ring-primary"
                    />
                    Primary traveller
                  </label>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, travellers: [...current.travellers, { ...emptyTraveller }] }))}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary"
              >
                <Plus className="h-4 w-4" /> Add traveller
              </button>
            </div>
          )}
        </form>
      </ManagementWizardPage>}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={deleteBooking}
        confirming={deleting}
        itemLabel={deleteTarget?.booking_code || 'this booking'}
        title="Delete booking"
        message="This booking and all associated itinerary items, vouchers, and traveler entries will be permanently deleted."
      />
    </div>
  );
};

export default BookingManagementWizard;
