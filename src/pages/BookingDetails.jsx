import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  BedDouble,
  CalendarDays,
  CarFront,
  CheckCircle2,
  CircleAlert,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Download,
  Eye,
  FileText,
  FolderOpen,
  History,
  Hotel,
  Mail,
  Map,
  MapPin,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import Modal from '../component/common/Modal';
import NumericInput from '../component/common/NumericInput';
import PhoneInput from '../component/common/PhoneInput';
import ConfirmDeleteModal from '../component/common/ConfirmDeleteModal';
import ActionMenu from '../component/common/ActionMenu';
import CustomDatePicker from '../component/common/CustomDatePicker';
import DragDropUpload from '../component/common/DragDropUpload';
import MediaViewerModal from '../component/common/MediaViewerModal';
import DocumentListItem from '../component/common/DocumentListItem';
import PrivateDocumentPreview from '../component/common/PrivateDocumentPreview';
import SelectField from '../component/common/SelectField';
import BookingPaymentHistory from '../component/booking/BookingPaymentHistory';
import { apiCall, handleApiError } from '../utils/apiCall';
import { downloadPdfResponse } from '../utils/downloadPdf';
import { downloadPrivateDocument } from '../hooks/usePrivateDocumentFile';
import { useEnums } from '../context/EnumsContext';

const inputClass = 'w-full rounded-xl border border-border bg-surface px-3 py-3 text-sm text-content-muted outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const emptyTraveller = { full_name: '', traveler_type: 'ADULT', gender: '', date_of_birth: '', mobile: '', email: '', relationship_to_customer: '', is_primary: false };
const bookingDocumentTypes = ['TOUR_DOCUMENT', 'FLIGHT_TICKET', 'TRAIN_TICKET', 'HOTEL_VOUCHER', 'OTHER'];
const bookingDocumentTypeOptions = bookingDocumentTypes.map((type) => ({ value: type, label: type.replace(/_/g, ' ') }));
const bookingStatusOptions = ['TENTATIVE', 'CONFIRMED', 'CANCELLED', 'COMPLETED'].map((value) => ({ value, label: value }));
const bookingDetailSteps = [
  { label: 'Overview' },
  { label: 'Travellers' },
  { label: 'Itinerary' },
  { label: 'Guests & payment' },
  { label: 'Booking items' },
  { label: 'Arrangements' },
  { label: 'Status history' },
  { label: 'Documents' },
];
const statusTone = (value) => {
  const normalized = String(value || '').toUpperCase();
  if (['CONFIRMED', 'COMPLETED'].includes(normalized)) return 'bg-success-soft text-success';
  if (['CANCELLED', 'REJECTED'].includes(normalized)) return 'bg-danger-soft text-danger';
  if (['TENTATIVE', 'PENDING'].includes(normalized)) return 'bg-warning-soft text-warning';
  return 'bg-surface-muted text-content-muted';
};
const formatAmount = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const formatBookingDate = (value, includeTime = false) => {
  if (!value) return 'Not provided';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
};
const toLocalDateTime = (value) => value ? new Date(value).toISOString().slice(0, 16) : '';
const relatedDetails = (item, type) => {
  const value = item?.[type];
  return Array.isArray(value) ? value[0] || null : value || null;
};

const BookingField = ({ label, value }) => (
  <div className="min-w-0">
    <dt className="text-[10px] font-medium uppercase tracking-wide text-content-subtle">{label}</dt>
    <dd className="mt-1 break-words text-sm font-semibold text-content">
      {value === null || value === undefined || value === '' ? 'Not provided' : value}
    </dd>
  </div>
);

const BookingStepHeading = ({ number, title, description }) => (
  <div className="mb-4 flex items-start gap-3">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">{String(number).padStart(2, '0')}</span>
    <div>
      <h2 className="text-sm font-bold text-content">{title}</h2>
      <p className="mt-1 text-xs text-content-subtle">{description}</p>
    </div>
  </div>
);

const SummaryMetric = ({ label, value, detail, icon: Icon, tone = 'primary' }) => {
  const toneClasses = {
    primary: 'bg-primary-soft text-primary',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    info: 'bg-info-soft text-info',
  };
  return (
    <article className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-content-subtle">{label}</p>
          <p className="mt-2 truncate text-lg font-bold tracking-tight text-content">{value}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClasses[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {detail && <p className="mt-3 text-xs text-content-subtle">{detail}</p>}
    </article>
  );
};

const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-muted/40 px-5 py-8 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
      <Icon className="h-6 w-6" />
    </span>
    <h3 className="mt-4 text-sm font-semibold text-content">{title}</h3>
    <p className="mt-1 max-w-md text-xs leading-5 text-content-subtle">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

const BookingDetails = () => {
  const navigate = useNavigate();
  const { bookingId } = useParams();
  const { getEnumOptions } = useEnums();
  const roomTypeOptions = getEnumOptions('RoomType');
  const vehicleTypeOptions = getEnumOptions('VehicleType');
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const [status, setStatus] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isSendOpen, setIsSendOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [isTravellerOpen, setIsTravellerOpen] = useState(false);
  const [traveller, setTraveller] = useState(emptyTraveller);
  const [editingTravellerId, setEditingTravellerId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [travellerDeleteTarget, setTravellerDeleteTarget] = useState(null);
  const [isTripItemModalOpen, setIsTripItemModalOpen] = useState(false);
  const [tripItemTarget, setTripItemTarget] = useState(null);
  const [tripItemType, setTripItemType] = useState('');
  const [tripItemForm, setTripItemForm] = useState({});
  const [tripItemSaving, setTripItemSaving] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [invoiceDownloading, setInvoiceDownloading] = useState(false);
  const [downloadingPaymentId, setDownloadingPaymentId] = useState(null);
  const [isDocumentUploadOpen, setIsDocumentUploadOpen] = useState(false);
  const [documentSaving, setDocumentSaving] = useState(false);
  const [previewDocument, setPreviewDocument] = useState(null);
  const [documentForm, setDocumentForm] = useState({
    file: '',
    file_name: '',
    document_type: 'TOUR_DOCUMENT',
    title: '',
    description: '',
  });

  const loadBooking = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to fetch booking');
      setBooking(payload?.data || null); setStatus(payload?.data?.status || 'TENTATIVE');
    } catch (error) { handleApiError(error, 'Unable to load booking'); } finally { setLoading(false); }
  }, [bookingId]);
  useEffect(() => { loadBooking(); }, [loadBooking]);
  useEffect(() => { setActiveStep(0); }, [bookingId]);

  const loadDocuments = useCallback(async () => {
    if (!bookingId) return;
    setDocumentsLoading(true);
    try {
      const response = await apiCall(`/api/v1/admin/documents/booking?booking_id=${bookingId}&page=1&page_size=100`, 'GET');
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.detail || 'Unable to fetch booking documents');
      setDocuments(Array.isArray(payload?.data) ? payload.data : []);
    } catch (error) {
      handleApiError(error, 'Unable to load booking documents');
    } finally {
      setDocumentsLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { loadDocuments(); }, [loadDocuments]);

  const updateStatus = async (event) => {
    event.preventDefault(); setSaving(true);
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}/status`, 'PATCH', { status, reason: statusReason });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to update booking status');
      toast.success(result?.message || 'Booking status updated'); setIsStatusOpen(false); setStatusReason(''); await loadBooking();
    } catch (error) { handleApiError(error, 'Unable to update booking status'); } finally { setSaving(false); }
  };

  const sendBooking = async (event) => {
    event.preventDefault();
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}/send`, 'POST', { recipient_email: recipientEmail.trim() });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to send booking');
      toast.success(result?.message || 'Booking sent successfully'); setIsSendOpen(false); setRecipientEmail('');
    } catch (error) { handleApiError(error, 'Unable to send booking'); }
  };

  const downloadPdf = async () => {
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}/pdf`, 'GET');
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result?.message || result?.detail || 'Unable to generate booking PDF');
      }
      await downloadPdfResponse(response, `${booking.booking_code || 'booking'}.pdf`);
      toast.success('Booking PDF downloaded');
    } catch (error) { handleApiError(error, 'Unable to generate booking PDF'); }
  };

  const downloadInvoice = async () => {
    setInvoiceDownloading(true);
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}/invoice.pdf`, 'GET');
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result?.message || result?.detail || 'Unable to generate booking invoice');
      }
      await downloadPdfResponse(response, `${booking.booking_code || 'booking'}-invoice.pdf`);
      toast.success('Booking invoice downloaded');
    } catch (error) {
      handleApiError(error, 'Unable to generate booking invoice');
    } finally {
      setInvoiceDownloading(false);
    }
  };

  const downloadPaymentReceipt = async (payment) => {
    setDownloadingPaymentId(payment.id);
    try {
      const response = await apiCall(
        `/api/v1/admin/bookings/${bookingId}/payments/${payment.id}/receipt.pdf`,
        'GET',
      );
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result?.message || result?.detail || 'Unable to generate payment receipt');
      }
      await downloadPdfResponse(
        response,
        `${booking.booking_code || 'booking'}-payment-${payment.id}-receipt.pdf`,
      );
      toast.success('Payment receipt downloaded');
    } catch (error) {
      handleApiError(error, 'Unable to generate payment receipt');
    } finally {
      setDownloadingPaymentId(null);
    }
  };

  const downloadVoucher = async (voucherType) => {
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}/vouchers/${voucherType}.pdf`, 'GET');
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result?.message || result?.detail || `Unable to generate ${voucherType} voucher`);
      }
      await downloadPdfResponse(response, `${booking.booking_code || 'booking'}-${voucherType}-voucher.pdf`);
      toast.success(`${voucherType === 'hotel' ? 'Hotel' : 'Vehicle'} voucher downloaded`);
    } catch (error) {
      handleApiError(error, `Unable to generate ${voucherType} voucher`);
    }
  };

  const openTripItemDetails = (item, type) => {
    const details = relatedDetails(item, type) || {};
    setTripItemTarget(item);
    setTripItemType(type);
    setTripItemForm(type === 'hotel' ? {
      hotel_id: details.hotel_id || '',
      hotel_name: details.hotel_name || item.name || '',
      check_in: toLocalDateTime(details.check_in),
      check_out: toLocalDateTime(details.check_out),
      nights: details.nights || 1,
      room_count: details.room_count || 1,
      room_type: details.room_type || '',
      place: details.place || '',
      address: details.address || '',
      contact_person: details.contact_person || '',
      contact_number: details.contact_number || '',
      paid_by_traveller: details.paid_by_traveller ?? true,
    } : {
      vehicle_id: details.vehicle_id || '',
      vehicle_name: details.vehicle_name || item.name || '',
      vehicle_type: details.vehicle_type || '',
      start_date: toLocalDateTime(details.start_date),
      end_date: toLocalDateTime(details.end_date),
      rental_minutes: details.rental_minutes || 1,
      quantity: details.quantity || 1,
      pickup_location: details.pickup_location || '',
      drop_location: details.drop_location || '',
      owner_name: details.owner_name || '',
      owner_contact: details.owner_contact || '',
      driver_name: details.driver_name || '',
      driver_contact: details.driver_contact || '',
      registration_number: details.registration_number || '',
      paid_by_traveller: details.paid_by_traveller ?? true,
    });
    setIsTripItemModalOpen(true);
  };

  const saveTripItemDetails = async (event) => {
    event.preventDefault();
    if (!tripItemTarget) return;
    const isHotel = tripItemType === 'hotel';
    const startDate = isHotel ? tripItemForm.check_in : tripItemForm.start_date;
    const endDate = isHotel ? tripItemForm.check_out : tripItemForm.end_date;
    if (!tripItemForm[isHotel ? 'hotel_name' : 'vehicle_name']?.trim() || !startDate || !endDate) {
      toast.error('Name, start date, and end date are required');
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      toast.error('The end date must be after the start date');
      return;
    }
    const requiredCount = Number(tripItemForm[isHotel ? 'nights' : 'rental_minutes']);
    const quantity = Number(tripItemForm[isHotel ? 'room_count' : 'quantity']);
    if (requiredCount < 1 || quantity < 1) {
      toast.error(isHotel ? 'Nights and rooms must be at least one' : 'Rental minutes and quantity must be at least one');
      return;
    }

    setTripItemSaving(true);
    try {
      const payload = isHotel ? {
        ...tripItemForm,
        hotel_id: tripItemForm.hotel_id || null,
        check_in: new Date(tripItemForm.check_in).toISOString(),
        check_out: new Date(tripItemForm.check_out).toISOString(),
        nights: Number(tripItemForm.nights),
        room_count: Number(tripItemForm.room_count),
        room_type: tripItemForm.room_type || null,
      } : {
        ...tripItemForm,
        vehicle_id: tripItemForm.vehicle_id || null,
        start_date: new Date(tripItemForm.start_date).toISOString(),
        end_date: new Date(tripItemForm.end_date).toISOString(),
        vehicle_type: tripItemForm.vehicle_type || null,
        rental_minutes: Number(tripItemForm.rental_minutes),
        quantity: Number(tripItemForm.quantity),
      };
      const response = await apiCall(
        `/api/v1/admin/bookings/${bookingId}/trip-items/${tripItemTarget.id}/${tripItemType}`,
        'PUT',
        payload
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || `Unable to save ${tripItemType} details`);
      toast.success(result?.message || `${tripItemType === 'hotel' ? 'Hotel' : 'Vehicle'} details saved`);
      setIsTripItemModalOpen(false);
      await loadBooking();
    } catch (error) {
      handleApiError(error, `Unable to save ${tripItemType} details`);
    } finally {
      setTripItemSaving(false);
    }
  };

  const saveTraveller = async (event) => {
    event.preventDefault(); setSaving(true);
    try {
      const endpoint = editingTravellerId ? `/api/v1/admin/bookings/${bookingId}/travellers/${editingTravellerId}` : `/api/v1/admin/bookings/${bookingId}/travellers`;
      const method = editingTravellerId ? 'PATCH' : 'POST';
      const response = await apiCall(endpoint, method, { ...traveller, date_of_birth: traveller.date_of_birth || null });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || `Unable to ${editingTravellerId ? 'update' : 'add'} traveller`);
      toast.success(result?.message || `Traveller ${editingTravellerId ? 'updated' : 'added'}`); setIsTravellerOpen(false); setTraveller(emptyTraveller); setEditingTravellerId(null); await loadBooking();
    } catch (error) { handleApiError(error, `Unable to ${editingTravellerId ? 'update' : 'add'} traveller`); } finally { setSaving(false); }
  };

  const deleteTraveller = async () => {
    if (!travellerDeleteTarget) return;
    try {
      const response = await apiCall(`/api/v1/admin/bookings/${bookingId}/travellers/${travellerDeleteTarget.id}`, 'DELETE');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to delete traveller');
      toast.success(result?.message || 'Traveller deleted'); setTravellerDeleteTarget(null); await loadBooking();
    } catch (error) { handleApiError(error, 'Unable to delete traveller'); }
  };

  const uploadBookingDocument = async (event) => {
    event.preventDefault();
    if (!documentForm.file || !documentForm.title.trim()) {
      toast.error('Title and document file are required');
      return;
    }
    setDocumentSaving(true);
    try {
      const response = await apiCall('/api/v1/admin/documents', 'POST', {
        customer_id: booking.customer?.id || null,
        booking_id: bookingId,
        file: documentForm.file,
        file_name: documentForm.file_name || 'document',
        document_type: documentForm.document_type,
        title: documentForm.title.trim(),
        description: documentForm.description.trim() || null,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.message || result?.detail || 'Unable to upload booking document');
      toast.success(result?.message || 'Booking document uploaded');
      setIsDocumentUploadOpen(false);
      setDocumentForm({ file: '', file_name: '', document_type: 'TOUR_DOCUMENT', title: '', description: '' });
      await loadDocuments();
    } catch (error) {
      handleApiError(error, 'Unable to upload booking document');
    } finally {
      setDocumentSaving(false);
    }
  };

  const downloadBookingDocument = async (document) => {
    try {
      await downloadPrivateDocument(document);
    } catch (error) {
      handleApiError(error, 'Unable to download booking document');
    }
  };

  if (loading && !booking) return <div className="p-12 text-center text-sm text-content-subtle">Loading booking...</div>;
  if (!booking) return <div className="p-12 text-center text-content-subtle">Booking not found.</div>;

  const customerName = booking.customer?.name || booking.customer_name || 'Booking details';
  const bookingDateRange = [booking.departure_date, booking.return_date].filter(Boolean).map((date) => formatBookingDate(date)).join(' - ');
  const arrangementItems = (booking.items || []).filter((item) => {
    const itemType = String(item.item_type || '').toLowerCase();
    return itemType === 'hotel' || itemType === 'transport' || itemType === 'transfer';
  });
  const hasHotelTripItem = arrangementItems.some((item) => String(item.item_type || '').toLowerCase() === 'hotel');
  const hasVehicleTripItem = arrangementItems.some((item) => ['transport', 'transfer'].includes(String(item.item_type || '').toLowerCase()));
  const hasHotelVoucher = (booking.items || []).some((item) => relatedDetails(item, 'hotel'));
  const hasVehicleVoucher = (booking.items || []).some((item) => relatedDetails(item, 'vehicle'));
  const handleStepKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % bookingDetailSteps.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + bookingDetailSteps.length) % bookingDetailSteps.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = bookingDetailSteps.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    setActiveStep(nextIndex);
    document.getElementById(`booking-tab-${nextIndex}`)?.focus();
  };

  const totalAmount = Number(booking.total_amount) || 0;
  const paidAmount = Number(booking.paid_amount) || 0;
  const dueAmount = booking.due_amount == null ? Math.max(totalAmount - paidAmount, 0) : Number(booking.due_amount) || 0;
  const paidPercent = totalAmount > 0 ? Math.min(100, Math.max(0, (paidAmount / totalAmount) * 100)) : 0;
  const travellerCount = booking.travellers?.length || 0;
  const itemCount = booking.items?.length || 0;
  const itineraryCount = booking.itinerary?.length || 0;

  return (
    <>
    <div className="space-y-5 pb-8">
      <header className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <button type="button" onClick={() => navigate('/bookings')} className="mt-1 rounded-xl border border-border p-2 text-content-muted transition hover:bg-surface-muted" aria-label="Back to bookings"><ArrowLeft className="h-5 w-5" /></button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold tracking-wide text-primary">{booking.booking_code || 'Booking details'}</p>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${statusTone(booking.status)}`}>{booking.status || 'Tentative'}</span>
              </div>
              <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-content sm:text-2xl">{customerName}</h1>
              <p className="mt-1 text-sm text-content-subtle">{[booking.destination_name, bookingDateRange].filter(Boolean).join(' · ') || 'Travel dates not set'}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 pl-11 lg:pl-0">
            <button type="button" aria-label="Update booking status" title="Update booking status" onClick={() => setIsStatusOpen(true)} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-inverse transition hover:bg-primary-hover"><Pencil className="h-4 w-4" /><span>Update status</span></button>
            <ActionMenu
              menuId={`booking-actions-${booking.id || booking.booking_code}`}
              actions={[
                { label: 'Refresh booking', icon: <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />, onClick: loadBooking },
                { label: 'Booking calendar', icon: <CalendarDays className="h-4 w-4" />, onClick: () => navigate('/bookings/calendar') },
                { label: 'Send booking', icon: <Send className="h-4 w-4" />, onClick: () => { setRecipientEmail(booking.customer?.email || ''); setIsSendOpen(true); } },
                { label: 'Download PDF', icon: <Download className="h-4 w-4" />, onClick: downloadPdf },
              ]}
              trigger={(
                <button type="button" aria-label="More booking actions" title="More actions" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-content-muted transition hover:bg-surface-muted">
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              )}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-4">
          {[
            { label: 'Travel dates', value: bookingDateRange || 'Not set', icon: CalendarDays },
            { label: 'Travellers', value: travellerCount, icon: Users },
            { label: 'Itinerary days', value: itineraryCount, icon: Map },
            { label: 'Booking items', value: itemCount, icon: Package },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-2.5 bg-surface-muted/40 px-4 py-3">
              <Icon className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0"><p className="text-[10px] font-medium uppercase tracking-wide text-content-subtle">{label}</p><p className="truncate text-xs font-semibold text-content">{value}</p></div>
            </div>
          ))}
        </div>
      </header>

      <nav aria-label="Booking detail steps">
        <div role="tablist" aria-label="Booking details sections" className="overflow-x-auto border-b border-border">
          <div className="flex min-w-max items-center gap-1">
          {bookingDetailSteps.map(({ label }, index) => (
            <button
              key={label}
              id={`booking-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={activeStep === index}
              aria-controls="booking-details-panel"
              tabIndex={activeStep === index ? 0 : -1}
              onClick={() => setActiveStep(index)}
              onKeyDown={(event) => handleStepKeyDown(event, index)}
              className={`relative flex min-h-11 items-center whitespace-nowrap px-4 text-xs font-medium transition ${activeStep === index ? 'text-primary after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary' : 'text-content-subtle hover:text-content-muted'}`}
            >
              {label}
            </button>
          ))}
          </div>
        </div>
      </nav>

      <div id="booking-details-panel" role="tabpanel" aria-labelledby={`booking-tab-${activeStep}`} tabIndex={0} className="space-y-6">
        {activeStep === 0 && (
        <div>
          <BookingStepHeading number={1} title="Booking overview" description="A quick read on this trip, its payment position, and key booking details." />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryMetric label="Booking value" value={formatAmount(totalAmount)} detail="Total amount for this booking" icon={CircleDollarSign} />
            <SummaryMetric label="Received" value={formatAmount(paidAmount)} detail={`${paidPercent.toFixed(0)}% of booking value collected`} icon={Wallet} tone="success" />
            <SummaryMetric label="Balance due" value={formatAmount(dueAmount)} detail={dueAmount > 0 ? 'Payment still outstanding' : 'Booking fully paid'} icon={CreditCard} tone={dueAmount > 0 ? 'warning' : 'success'} />
            <SummaryMetric label="Gross profit" value={formatAmount(booking.gross_profit)} detail={`${Number(booking.profit_margin) || 0}% margin`} icon={TrendingUp} tone="info" />
          </div>
        </div>
        )}

          <div className="space-y-5">
              {activeStep === 0 && (
              <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
                <div className="flex items-center gap-4 border-b border-border bg-surface-muted/40 p-4 sm:p-5">
                  {booking.variant?.banner?.image ? <img src={booking.variant.banner.image} alt={booking.variant.banner.image_alt || booking.package?.title || "Tour package"} className="h-16 w-20 shrink-0 rounded-xl object-cover" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><MapPin className="h-6 w-6" /></span>}
                  <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-content-subtle">Trip package</p><h2 className="mt-1 truncate text-base font-bold text-content">{booking.package?.name || booking.variant?.name || 'Trip details'}</h2><p className="mt-1 truncate text-xs text-content-subtle">{booking.variant?.name || booking.destination_name || 'Travel package'}{booking.package?.season ? ` · ${booking.package.season}` : ''}</p></div>
                </div>
                <dl className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ['Customer', customerName],
                    ['Email', booking.customer?.email || booking.email],
                    ['Mobile', booking.customer?.mobile || booking.customer_mobile || booking.mobile],
                    ['Destination', booking.destination_name],
                    ['Booking type', booking.booking_type],
                    ['Source', booking.source],
                    ['Departure', formatBookingDate(booking.departure_date)],
                    ['Return', formatBookingDate(booking.return_date)],
                    ['Package season', booking.package?.season],
                    ['Offer', booking.offer?.name || booking.offer?.title],
                    ['Sales account', booking.sales_account?.name],
                    ['Created by', booking.created_by?.name],
                    ['Created', formatBookingDate(booking.created_at, true)],
                    ['Updated', formatBookingDate(booking.updated_at, true)],
                  ].map(([label, value]) => <div key={label} className="bg-surface px-4 py-3"><BookingField label={label} value={value} /></div>)}
                </dl>
                {booking.notes && <div className="m-4 rounded-xl border border-border bg-surface-muted/40 p-4 sm:m-5"><p className="text-[10px] font-bold uppercase tracking-wide text-content-subtle">Booking notes</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-content">{booking.notes}</p></div>}
              </section>
              )}
              {activeStep === 1 && (
              <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">02</span>
                    <div><h2 className="text-sm font-bold text-content">Travellers <span className="ml-1 text-xs font-medium text-content-subtle">({travellerCount})</span></h2><p className="mt-1 text-xs text-content-subtle">Passenger profiles and their contact details.</p></div>
                  </div>
                  <button type="button" onClick={() => { setTraveller(emptyTraveller); setEditingTravellerId(null); setIsTravellerOpen(true); }} className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse transition hover:bg-primary-hover"><Plus className="h-4 w-4" /> Add traveller</button>
                </div>
                {travellerCount === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="No traveller profiles yet"
                    description="Add the people travelling so their passenger and contact details are available at a glance."
                    action={<button type="button" onClick={() => { setTraveller(emptyTraveller); setEditingTravellerId(null); setIsTravellerOpen(true); }} className="rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse">Add first traveller</button>}
                  />
                ) : (
                  <>
                    <div className="grid gap-3 lg:hidden">
                      {(booking.travellers || []).map((travellerItem, index) => (
                        <article key={travellerItem.id || index} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface">
                          <div className="flex items-start gap-3 p-4">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><UserRound className="h-5 w-5" /></span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="break-words text-sm font-bold text-content">{travellerItem.full_name || 'Unnamed traveller'}</h3>
                                {travellerItem.is_primary && <span className="rounded-full bg-primary-soft px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-primary">Primary contact</span>}
                              </div>
                              <p className="mt-1 text-xs text-content-subtle">{[travellerItem.traveler_type || travellerItem.relationship_to_customer, travellerItem.gender].filter(Boolean).join(' · ') || 'Traveller details'}</p>
                            </div>
                            <button type="button" onClick={() => setTravellerDeleteTarget(travellerItem)} className="shrink-0 rounded-lg p-2 text-content-subtle transition hover:bg-danger-soft hover:text-danger" title="Delete traveller" aria-label={`Delete ${travellerItem.full_name || 'traveller'}`}><Trash2 className="h-4 w-4" /></button>
                          </div>
                          <dl className="grid grid-cols-1 gap-2 border-t border-border bg-surface-muted/40 p-3 min-[420px]:grid-cols-2">
                            <div className="min-w-0 rounded-lg bg-surface px-3 py-2"><dt className="text-[9px] font-semibold uppercase tracking-wide text-content-subtle">Date of birth</dt><dd className="mt-1 text-xs text-content">{travellerItem.date_of_birth ? formatBookingDate(travellerItem.date_of_birth) : '—'}</dd></div>
                            <div className="min-w-0 rounded-lg bg-surface px-3 py-2"><dt className="text-[9px] font-semibold uppercase tracking-wide text-content-subtle">Mobile</dt><dd className="mt-1 break-words text-xs text-content">{travellerItem.mobile || '—'}</dd></div>
                            <div className="min-w-0 rounded-lg bg-surface px-3 py-2 min-[420px]:col-span-2"><dt className="text-[9px] font-semibold uppercase tracking-wide text-content-subtle">Email</dt><dd className="mt-1 break-all text-xs text-content">{travellerItem.email || '—'}</dd></div>
                          </dl>
                        </article>
                      ))}
                    </div>
                    <div className="hidden overflow-hidden rounded-xl border border-border lg:block">
                    <table className="w-full table-fixed divide-y divide-border text-left text-xs">
                      <thead className="bg-surface-muted text-[10px] font-semibold uppercase tracking-wide text-content-subtle">
                        <tr>
                          <th scope="col" className="w-[22%] px-3 py-3">Traveller</th>
                          <th scope="col" className="w-[16%] px-3 py-3">Type / gender</th>
                          <th scope="col" className="w-[14%] px-3 py-3">Date of birth</th>
                          <th scope="col" className="w-[16%] px-3 py-3">Mobile</th>
                          <th scope="col" className="w-[22%] px-3 py-3">Email</th>
                          <th scope="col" className="w-[10%] px-3 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {(booking.travellers || []).map((travellerItem, index) => (
                          <tr key={travellerItem.id || index} className="transition-colors hover:bg-primary-soft/30">
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-2">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><UserRound className="h-4 w-4" /></span>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-content">{travellerItem.full_name || 'Unnamed traveller'}</p>
                                  {travellerItem.is_primary && <span className="mt-1 inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">Primary contact</span>}
                                </div>
                              </div>
                            </td>
                            <td className="truncate px-3 py-3.5 text-content-muted" title={[travellerItem.traveler_type || travellerItem.relationship_to_customer, travellerItem.gender].filter(Boolean).join(' · ')}>{[travellerItem.traveler_type || travellerItem.relationship_to_customer, travellerItem.gender].filter(Boolean).join(' · ') || '—'}</td>
                            <td className="truncate px-3 py-3.5 text-content-muted">{travellerItem.date_of_birth ? formatBookingDate(travellerItem.date_of_birth) : '—'}</td>
                            <td className="truncate px-3 py-3.5 text-content-muted">{travellerItem.mobile || '—'}</td>
                            <td className="truncate px-3 py-3.5 text-content-muted" title={travellerItem.email || ''}>{travellerItem.email || '—'}</td>
                            <td className="px-3 py-3.5 text-right">
                              <button type="button" onClick={() => setTravellerDeleteTarget(travellerItem)} className="rounded-lg p-2 text-content-subtle transition hover:bg-danger-soft hover:text-danger" title="Delete traveller" aria-label={`Delete ${travellerItem.full_name || 'traveller'}`}><Trash2 className="h-4 w-4" /></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </section>
              )}

              {activeStep === 2 && (
              <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-5 flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">03</span><div><h2 className="text-sm font-bold text-content">Trip itinerary</h2><p className="mt-1 text-xs text-content-subtle">{itineraryCount} planned days in travel order.</p></div></div>
                {itineraryCount === 0 ? (
                  <EmptyState icon={Map} title="Itinerary not added" description="Daily plans, overnight locations, and meal details will appear here once they are attached to the booking." />
                ) : (
                  <ol className="space-y-3">
                    {[...(booking.itinerary || [])].sort((a, b) => Number(a.day_number || 0) - Number(b.day_number || 0)).map((day, index) => (
                      <li key={day.id || `${day.day_number}-${index}`} className="grid gap-3 sm:grid-cols-[5.5rem_1fr]">
                        <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:justify-center sm:rounded-xl sm:bg-primary-soft sm:px-3">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Day {day.day_number || index + 1}</span>
                          <span className="text-xs font-medium text-content-subtle">{formatBookingDate(day.date)}</span>
                        </div>
                        <article className="relative rounded-2xl border border-border bg-surface p-4">
                          {index < itineraryCount - 1 && <span className="absolute -bottom-4 left-5 z-10 hidden h-4 border-l border-dashed border-primary/50 sm:block" />}
                          <div className="flex items-start gap-3">
                            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><MapPin className="h-4 w-4" /></span>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-bold text-content">{day.title || 'Itinerary day'}</h3>
                              {day.description && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-content-muted">{day.description}</p>}
                              {(day.overnight_location || day.meal_plan) && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {day.overnight_location && <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[10px] font-medium text-content-muted"><Hotel className="h-3.5 w-3.5 text-primary" /> {day.overnight_location}</span>}
                                  {day.meal_plan && <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[10px] font-medium text-content-muted"><Clock3 className="h-3.5 w-3.5 text-primary" /> {day.meal_plan}</span>}
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              )}
              {activeStep === 3 && (
              <div className="space-y-5">
                <section className="rounded-2xl border border-border bg-surface p-5">
                  <div className="mb-4 flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">04</span><div><h2 className="text-sm font-bold text-content">Guests & payment</h2><p className="mt-1 text-xs text-content-subtle">Passenger counts, booking totals and payment history.</p></div></div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <SummaryMetric label="Total guests" value={Number(booking.adult_count || 0) + Number(booking.child_count || 0) + Number(booking.senior_count || 0)} detail="Across all age groups" icon={Users} />
                    <SummaryMetric label="Adults" value={booking.adult_count ?? 0} detail="Travelling adults" icon={UserRound} tone="info" />
                    <SummaryMetric label="Children & seniors" value={Number(booking.child_count || 0) + Number(booking.senior_count || 0)} detail={`${booking.child_count ?? 0} children · ${booking.senior_count ?? 0} seniors`} icon={Users} tone="warning" />
                  </div>
                  <div className="mt-4 rounded-2xl border border-border bg-surface-muted/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><p className="text-[10px] font-bold uppercase tracking-wide text-content-subtle">Payment progress</p><p className="mt-1 text-lg font-bold text-content">{formatAmount(paidAmount)} <span className="text-xs font-medium text-content-subtle">of {formatAmount(totalAmount)}</span></p></div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${dueAmount > 0 ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success'}`}>{dueAmount > 0 ? `${formatAmount(dueAmount)} due` : 'Paid in full'}</span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Booking amount paid" aria-valuenow={Math.round(paidPercent)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-success transition-all" style={{ width: `${paidPercent}%` }} /></div>
                    <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                      <div><p className="text-content-subtle">Subtotal</p><p className="mt-1 font-semibold text-content">{formatAmount(booking.subtotal)}</p></div>
                      <div><p className="text-content-subtle">Discount</p><p className="mt-1 font-semibold text-content">{formatAmount(booking.discount_amount)}</p></div>
                      <div><p className="text-content-subtle">Gross profit</p><p className="mt-1 font-semibold text-content">{formatAmount(booking.gross_profit)}</p></div>
                    </div>
                  </div>
                </section>
                <BookingPaymentHistory
                  key={bookingId}
                  bookingId={bookingId}
                  onRefreshBooking={loadBooking}
                  onDownloadInvoice={downloadInvoice}
                  invoiceDownloading={invoiceDownloading}
                  onDownloadPaymentReceipt={downloadPaymentReceipt}
                  downloadingPaymentId={downloadingPaymentId}
                />
              </div>
              )}
              {activeStep === 4 && (
              <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-4 flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">05</span><div><h2 className="text-sm font-bold text-content">Booking items <span className="ml-1 text-xs font-medium text-content-subtle">({itemCount})</span></h2><p className="mt-1 text-xs text-content-subtle">Services, stays, transport, and extras attached to this booking.</p></div></div>
                {itemCount === 0 ? (
                  <EmptyState icon={Package} title="No additional items" description="Any included services, hotel stays, vehicles, or extras will be organized here." />
                ) : (
                  <ul className="grid gap-3 xl:grid-cols-2">
                    {(booking.items || []).map((item, index) => {
                      const itemHotels = Array.isArray(item.hotel) ? item.hotel : item.hotel ? [item.hotel] : [];
                      const itemVehicles = Array.isArray(item.vehicle) ? item.vehicle : item.vehicle ? [item.vehicle] : [];
                      const itemAmount = item.total_price ?? item.amount ?? item.price;
                      return (
                        <li key={item.id || index} className="overflow-hidden rounded-2xl border border-border bg-surface">
                          <div className="flex items-start gap-3 p-4">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Package className="h-5 w-5" /></span>
                            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-sm font-bold text-content">{item.name || item.title || 'Booking item'}</h3>{itemAmount != null && <span className="whitespace-nowrap text-sm font-bold text-content">{formatAmount(itemAmount)}</span>}</div><p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-content-subtle">{item.type || item.category || item.item_type || 'Service'}</p>{item.description && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-content-muted">{item.description}</p>}</div>
                          </div>
                          {(itemHotels.length > 0 || itemVehicles.length > 0) && (
                            <div className="grid gap-2 border-t border-border bg-surface-muted/40 p-3">
                              {itemHotels.map((hotel, hotelIndex) => <div key={hotel.id || hotelIndex} className="flex items-start gap-2 rounded-xl border border-border bg-surface p-3"><BedDouble className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div className="min-w-0"><p className="text-xs font-semibold text-content">{hotel.hotel_name || 'Hotel stay'}</p><p className="mt-1 text-[10px] leading-4 text-content-subtle">{[hotel.check_in && `Check-in ${formatBookingDate(hotel.check_in, true)}`, hotel.check_out && `Check-out ${formatBookingDate(hotel.check_out, true)}`, hotel.nights != null && `${hotel.nights} nights`, hotel.room_count != null && `${hotel.room_count} rooms`, hotel.room_type].filter(Boolean).join(' · ')}</p></div></div>)}
                              {itemVehicles.map((vehicle, vehicleIndex) => <div key={vehicle.id || vehicleIndex} className="flex items-start gap-2 rounded-xl border border-border bg-surface p-3"><CarFront className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div className="min-w-0"><p className="text-xs font-semibold text-content">{vehicle.vehicle_name || 'Vehicle booking'}</p><p className="mt-1 text-[10px] leading-4 text-content-subtle">{[vehicle.vehicle_type, vehicle.start_date && `Start ${formatBookingDate(vehicle.start_date, true)}`, vehicle.end_date && `End ${formatBookingDate(vehicle.end_date, true)}`, vehicle.rental_minutes != null && `${vehicle.rental_minutes} minutes`, vehicle.quantity != null && `Quantity ${vehicle.quantity}`].filter(Boolean).join(' · ')}</p></div></div>)}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              )}
              {activeStep === 5 && (
              <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">06</span><div><h2 className="text-sm font-bold text-content">Hotel & vehicle arrangements</h2><p className="mt-1 text-xs text-content-subtle">Review or update supplier details for each trip item.</p></div></div><div className="flex flex-wrap gap-2">{['hotel', 'vehicle'].map((type) => { const hasVoucher = type === 'hotel' ? hasHotelVoucher : hasVehicleVoucher; return <button key={type} type="button" onClick={() => downloadVoucher(type)} disabled={!hasVoucher} title={hasVoucher ? `Download ${type} voucher` : `Add ${type} details before downloading a voucher`} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-content-muted disabled:cursor-not-allowed disabled:opacity-40"><Download className="h-4 w-4" /> {type === 'hotel' ? 'Hotel' : 'Vehicle'} voucher</button>; })}</div></div>
                <div className="mb-4 flex flex-wrap gap-2">
                  {!hasHotelTripItem && <button type="button" onClick={() => openTripItemDetails({ id: 'new', name: '' }, 'hotel')} className="inline-flex items-center gap-1.5 rounded-xl border border-primary px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary-soft"><Plus className="h-4 w-4" /> Add hotel</button>}
                  {!hasVehicleTripItem && <button type="button" onClick={() => openTripItemDetails({ id: 'new', name: '' }, 'vehicle')} className="inline-flex items-center gap-1.5 rounded-xl border border-primary px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary-soft"><Plus className="h-4 w-4" /> Add vehicle</button>}
                </div>
                {arrangementItems.length === 0 ? (
                  <EmptyState icon={Hotel} title="No arrangements recorded" description="Add a hotel stay or vehicle arrangement to keep supplier and travel logistics in one place." />
                ) : (
                  <ul className="grid gap-3 lg:grid-cols-2">
                    {arrangementItems.map((item) => {
                      const itemType = String(item.item_type || '').toLowerCase();
                      const detailType = itemType === 'hotel' ? 'hotel' : 'vehicle';
                      const detail = relatedDetails(item, detailType);
                      const Icon = detailType === 'hotel' ? BedDouble : CarFront;
                      const saved = Boolean(detail);
                      const detailSummary = detailType === 'hotel'
                        ? [detail?.hotel_name || detail?.supplier_name, detail?.check_in && `Check-in ${formatBookingDate(detail.check_in, true)}`, detail?.check_out && `Check-out ${formatBookingDate(detail.check_out, true)}`, detail?.nights != null && `${detail.nights} nights`, detail?.room_count != null && `${detail.room_count} rooms`, detail?.room_type]
                        : [detail?.vehicle_name || detail?.supplier_name, detail?.vehicle_type, detail?.start_date && `Start ${formatBookingDate(detail.start_date, true)}`, detail?.end_date && `End ${formatBookingDate(detail.end_date, true)}`, detail?.rental_minutes != null && `${detail.rental_minutes} minutes`];
                      return (
                        <li key={item.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
                          <div className="flex items-start gap-3 p-4">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon className="h-5 w-5" /></span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-bold text-content">{item.name || (detailType === 'hotel' ? 'Hotel stay' : 'Vehicle arrangement')}</h3><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${saved ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>{saved ? <CheckCircle2 className="h-3 w-3" /> : <CircleAlert className="h-3 w-3" />}{saved ? 'Details ready' : 'Needs details'}</span></div>
                              <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-content-subtle">{detailType === 'hotel' ? 'Accommodation' : 'Transport'}</p>
                              {saved && <p className="mt-3 text-xs leading-5 text-content-muted">{detailSummary.filter(Boolean).join(' · ') || 'Supplier details saved'}</p>}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/40 px-4 py-3">
                            <button type="button" onClick={() => openTripItemDetails(item, detailType)} className="text-xs font-semibold text-primary hover:underline">{saved ? `Edit ${detailType} details` : `Add ${detailType} details`}</button>
                            {saved && <span className="text-[10px] text-content-subtle">{detail?.supplier_name || detail?.vendor_name || 'Supplier not specified'}</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              )}
              {activeStep === 6 && (
              <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-5 flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">07</span><div><h2 className="text-sm font-bold text-content">Status history</h2><p className="mt-1 text-xs text-content-subtle">An audit trail of booking status changes.</p></div></div>
                {(booking.status_history || []).length === 0 ? (
                  <EmptyState icon={History} title="No status changes yet" description="As the booking moves through its lifecycle, each status update and reason will be recorded here." />
                ) : (
                  <ol className="space-y-0">
                    {[...(booking.status_history || [])].map((history, index, list) => (
                      <li key={history.id || `${history.changed_at}-${index}`} className="relative grid gap-3 pb-5 last:pb-0 sm:grid-cols-[9rem_1fr]">
                        {index < list.length - 1 && <span className="absolute left-[1.05rem] top-9 bottom-0 border-l border-dashed border-border sm:left-[7.9rem]" />}
                        <div className="flex items-center gap-2 text-[10px] font-medium text-content-subtle sm:pt-2"><Clock3 className="h-3.5 w-3.5 shrink-0" />{formatBookingDate(history.changed_at || history.created_at, true)}</div>
                        <article className="relative rounded-2xl border border-border bg-surface-muted/30 p-4">
                          <span className="absolute -left-[1.8rem] top-4 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-primary text-inverse sm:-left-[1.15rem]"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                          <div className="flex flex-wrap items-center gap-2">
                            {history.from_status ? <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide ${statusTone(history.from_status)}`}>{history.from_status}</span> : <span className="text-xs font-semibold text-content-subtle">Created</span>}
                            {history.from_status && <span className="text-content-subtle">→</span>}
                            <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide ${statusTone(history.to_status)}`}>{history.to_status || 'Updated'}</span>
                          </div>
                          <p className="mt-2 text-xs leading-5 text-content-muted">{history.reason || 'No reason provided'}</p>
                          {history.changed_by?.name && <p className="mt-2 text-[10px] text-content-subtle">Updated by {history.changed_by.name}</p>}
                        </article>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              )}
          </div>
        {activeStep === 7 && (
          <section aria-label="Booking documents" className="rounded-2xl border border-border bg-surface p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-inverse">08</span><div><h2 className="text-sm font-bold text-content">Booking documents <span className="ml-1 text-xs font-medium text-content-subtle">({documents.length})</span></h2><p className="mt-1 text-xs text-content-subtle">Tickets, vouchers, and other booking files.</p></div></div><button type="button" onClick={() => setIsDocumentUploadOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-inverse hover:bg-primary-hover"><Plus className="h-4 w-4" /> Upload document</button></div>
          {documentsLoading ? (
            <div className="space-y-3" aria-label="Loading booking documents">
              {[0, 1, 2].map((item) => <div key={item} className="flex animate-pulse items-center gap-3 rounded-2xl border border-border p-4"><div className="h-10 w-10 rounded-xl bg-surface-muted" /><div className="flex-1 space-y-2"><div className="h-3 w-1/3 rounded bg-surface-muted" /><div className="h-2.5 w-2/3 rounded bg-surface-muted" /></div><div className="h-8 w-20 rounded-lg bg-surface-muted" /></div>)}
            </div>
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="Your booking files will live here"
              description="Keep tickets, vouchers, confirmations, and other travel documents together. Upload a file to make it available from this booking."
              action={<button type="button" onClick={() => setIsDocumentUploadOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-inverse"><Plus className="h-4 w-4" /> Upload first document</button>}
            />
          ) : (
            <div className="space-y-3">
              {documents.map((document) => (
                <DocumentListItem
                  key={document.id}
                  document={document}
                  subtitle={document.description || 'Booking document'}
                  onPreview={setPreviewDocument}
                  details={[
                    { label: 'Uploaded by', value: document.uploader_name || 'N/A' },
                    { label: 'Type', value: (document.document_type || 'Document').replaceAll('_', ' '), badge: true },
                    { label: 'Uploaded date', value: document.uploaded_at ? formatBookingDate(document.uploaded_at) : 'Date unavailable' },
                  ]}
                  actions={[
                    {
                      label: 'Preview Document',
                      icon: <Eye className="h-4 w-4 text-success" />,
                      onClick: () => setPreviewDocument(document),
                    },
                    {
                      label: 'Download Document',
                      icon: <Download className="h-4 w-4 text-info" />,
                      onClick: () => downloadBookingDocument(document),
                    },
                  ]}
                />
              ))}
            </div>
          )}
          </section>
        )}
      </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center justify-between gap-3"><p className="text-xs font-semibold text-content">Step {activeStep + 1} of {bookingDetailSteps.length}<span className="ml-2 font-normal text-content-subtle">· {bookingDetailSteps[activeStep].label}</span></p><span className="text-[10px] font-medium text-content-subtle">{Math.round(((activeStep + 1) / bookingDetailSteps.length) * 100)}% viewed</span></div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label="Booking sections viewed" aria-valuenow={activeStep + 1} aria-valuemin={1} aria-valuemax={bookingDetailSteps.length}><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((activeStep + 1) / bookingDetailSteps.length) * 100}%` }} /></div>
          <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setActiveStep((step) => Math.max(0, step - 1))} disabled={activeStep === 0} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-content-muted transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40">
            Previous
          </button>
          <button type="button" onClick={() => setActiveStep((step) => Math.min(bookingDetailSteps.length - 1, step + 1))} disabled={activeStep === bookingDetailSteps.length - 1} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-inverse transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40">
            Next
          </button>
          </div>
        </div>
    </div>
    <MediaViewerModal isOpen={!!previewDocument} onClose={() => setPreviewDocument(null)}>
      {previewDocument && <PrivateDocumentPreview document={previewDocument} />}
    </MediaViewerModal>
    <Modal isOpen={isDocumentUploadOpen} onClose={() => setIsDocumentUploadOpen(false)} title="Upload booking document" icon={FileText} size="lg" footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setIsDocumentUploadOpen(false)} className="rounded-xl border border-border-strong px-4 py-3 text-sm font-semibold text-content-muted">Cancel</button><button type="submit" form="booking-document-form" disabled={documentSaving} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse disabled:opacity-60">{documentSaving ? 'Uploading...' : 'Upload document'}</button></div>}>
      <form id="booking-document-form" onSubmit={uploadBookingDocument} className="space-y-4">
        <label className="block text-sm font-medium text-content-muted">Document type
          <SelectField
            className="mt-1"
            options={bookingDocumentTypeOptions}
            value={bookingDocumentTypeOptions.find((option) => option.value === documentForm.document_type) || null}
            onChange={(option) => setDocumentForm((current) => ({ ...current, document_type: option?.value || bookingDocumentTypes[0] }))}
            isSearchable={false}
            menuPlacement="auto"
          />
        </label>
        <label className="block text-sm font-medium text-content-muted">Title
          <input value={documentForm.title} onChange={(event) => setDocumentForm((current) => ({ ...current, title: event.target.value }))} className={`${inputClass} mt-1`} required maxLength={200} />
        </label>
        <label className="block text-sm font-medium text-content-muted">Description
          <textarea value={documentForm.description} onChange={(event) => setDocumentForm((current) => ({ ...current, description: event.target.value }))} className={`${inputClass} mt-1`} rows={3} />
        </label>
        <DragDropUpload label="Document file" value={documentForm.file} accept="application/pdf,image/*" helperText="PDF, JPG, PNG, TIFF" onChange={(url, _result, file) => setDocumentForm((current) => ({ ...current, file: url, file_name: file?.name || '' }))} />
      </form>
    </Modal>
    <Modal
      isOpen={isTripItemModalOpen}
      onClose={() => { if (!tripItemSaving) setIsTripItemModalOpen(false); }}
      title={`${relatedDetails(tripItemTarget, tripItemType) ? 'Edit' : 'Add'} ${tripItemType} details`}
      icon={Pencil}
      size="lg"
      footer={(
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setIsTripItemModalOpen(false)} disabled={tripItemSaving} className="rounded-xl border border-border-strong px-4 py-3 text-sm font-semibold text-content-muted">Cancel</button>
          <button type="submit" form="trip-item-details-form" disabled={tripItemSaving} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse disabled:opacity-60">{tripItemSaving ? 'Saving...' : 'Save details'}</button>
        </div>
      )}
    >
      <form id="trip-item-details-form" onSubmit={saveTripItemDetails} className="grid gap-4 text-content-muted md:grid-cols-2">
        <label className="text-sm font-medium">{tripItemType === 'hotel' ? 'Hotel name *' : 'Vehicle name *'}
          <input required value={tripItemForm[tripItemType === 'hotel' ? 'hotel_name' : 'vehicle_name'] || ''} onChange={(event) => setTripItemForm((current) => ({ ...current, [tripItemType === 'hotel' ? 'hotel_name' : 'vehicle_name']: event.target.value }))} className={`${inputClass} mt-1`} />
        </label>
        {tripItemType === 'hotel' ? (
          <>
            <label className="text-sm font-medium">Room type
              <SelectField className="mt-1" options={roomTypeOptions} value={roomTypeOptions.find((option) => option.value === tripItemForm.room_type) || null} onChange={(option) => setTripItemForm((current) => ({ ...current, room_type: option?.value || '' }))} isSearchable={false} isClearable menuPlacement="auto" />
            </label>
            {['check_in', 'check_out'].map((field) => <div key={field}><label className="mb-1 block text-sm font-medium">{field === 'check_in' ? 'Check-in *' : 'Check-out *'}</label><CustomDatePicker value={tripItemForm[field] || ''} includeTime onChange={(value) => setTripItemForm((current) => ({ ...current, [field]: value }))} /></div>)}
            {['nights', 'room_count'].map((field) => <label key={field} className="text-sm font-medium">{field === 'nights' ? 'Nights *' : 'Rooms *'}
              <NumericInput required min="1" value={tripItemForm[field] ?? 1} onValueChange={(value) => setTripItemForm((current) => ({ ...current, [field]: value }))} className={`${inputClass} mt-1`} />
            </label>)}
            {['place', 'address', 'contact_person', 'contact_number'].map((field) => field === 'contact_number' ? (
              <div key={field}>
                <label htmlFor="trip-item-contact-number" className="text-sm font-medium">{field.replaceAll('_', ' ')}</label>
                <PhoneInput id="trip-item-contact-number" label="Contact number" value={tripItemForm[field] || ''} onChange={(value) => setTripItemForm((current) => ({ ...current, [field]: value }))} className="mt-1" />
              </div>
            ) : (
              <label key={field} className="text-sm font-medium">{field.replaceAll('_', ' ')}
                <input value={tripItemForm[field] || ''} onChange={(event) => setTripItemForm((current) => ({ ...current, [field]: event.target.value }))} className={`${inputClass} mt-1`} />
              </label>
            ))}
          </>
        ) : (
          <>
            <label className="text-sm font-medium">Vehicle type
              <SelectField className="mt-1" options={vehicleTypeOptions} value={vehicleTypeOptions.find((option) => option.value === tripItemForm.vehicle_type) || null} onChange={(option) => setTripItemForm((current) => ({ ...current, vehicle_type: option?.value || '' }))} isSearchable={false} isClearable menuPlacement="auto" />
            </label>
            {['start_date', 'end_date'].map((field) => <div key={field}><label className="mb-1 block text-sm font-medium">{field === 'start_date' ? 'Start date *' : 'End date *'}</label><CustomDatePicker value={tripItemForm[field] || ''} includeTime onChange={(value) => setTripItemForm((current) => ({ ...current, [field]: value }))} /></div>)}
            {['rental_minutes', 'quantity'].map((field) => <label key={field} className="text-sm font-medium">{field.replaceAll('_', ' ')} *
              <NumericInput required min="1" value={tripItemForm[field] ?? 1} onValueChange={(value) => setTripItemForm((current) => ({ ...current, [field]: value }))} className={`${inputClass} mt-1`} />
            </label>)}
            {['pickup_location', 'drop_location', 'owner_name', 'owner_contact', 'driver_name', 'driver_contact', 'registration_number'].map((field) => ['owner_contact', 'driver_contact'].includes(field) ? (
              <div key={field}>
                <label htmlFor={`trip-item-${field}`} className="text-sm font-medium">{field.replaceAll('_', ' ')}</label>
                <PhoneInput id={`trip-item-${field}`} label={field.replaceAll('_', ' ')} value={tripItemForm[field] || ''} onChange={(value) => setTripItemForm((current) => ({ ...current, [field]: value }))} className="mt-1" />
              </div>
            ) : (
              <label key={field} className="text-sm font-medium">{field.replaceAll('_', ' ')}
                <input value={tripItemForm[field] || ''} onChange={(event) => setTripItemForm((current) => ({ ...current, [field]: event.target.value }))} className={`${inputClass} mt-1`} />
              </label>
            ))}
          </>
        )}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(tripItemForm.paid_by_traveller)} onChange={(event) => setTripItemForm((current) => ({ ...current, paid_by_traveller: event.target.checked }))} />Paid by traveller</label>
      </form>
    </Modal>
    <Modal isOpen={isStatusOpen} onClose={() => setIsStatusOpen(false)} title="Update booking status" icon={RefreshCw} size="md" footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setIsStatusOpen(false)} className="rounded-xl border border-border-strong px-4 py-3 text-sm font-semibold text-content-muted">Cancel</button><button type="submit" form="booking-status-form" disabled={saving} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse">Save status</button></div>}>
      <form id="booking-status-form" onSubmit={updateStatus} className="space-y-4">
        <SelectField
          options={bookingStatusOptions}
          value={bookingStatusOptions.find((option) => option.value === status) || null}
          onChange={(option) => setStatus(option?.value || '')}
          isSearchable={false}
          menuPlacement="auto"
        />
        <textarea value={statusReason} onChange={(event) => setStatusReason(event.target.value)} className={`${inputClass} min-h-24`} placeholder="Reason" />
      </form>
    </Modal>
    <Modal isOpen={isSendOpen} onClose={() => setIsSendOpen(false)} title="Send booking" icon={Mail} size="sm" footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setIsSendOpen(false)} className="rounded-xl border border-border-strong px-4 py-3 text-sm font-semibold text-content-muted">Cancel</button><button type="submit" form="booking-send-form" className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse">Send</button></div>}>
      <form id="booking-send-form" onSubmit={sendBooking}><input required type="email" value={recipientEmail} onChange={(event) => setRecipientEmail(event.target.value)} className={inputClass} placeholder="customer@example.com" /></form>
    </Modal>
    <Modal isOpen={isTravellerOpen} onClose={() => setIsTravellerOpen(false)} title={editingTravellerId ? 'Edit traveller' : 'Add traveller'} icon={UserRound} size="lg" footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setIsTravellerOpen(false)} className="rounded-xl border border-border-strong px-4 py-3 text-sm font-semibold text-content-muted">Cancel</button><button type="submit" form="traveller-form" disabled={saving} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-inverse">{saving ? 'Saving...' : editingTravellerId ? 'Save changes' : 'Add traveller'}</button></div>}>
      <form id="traveller-form" onSubmit={saveTraveller} className="grid gap-4 text-content-muted md:grid-cols-2">
        {Object.entries(traveller).filter(([key]) => key !== 'is_primary').map(([key, value]) => key === 'date_of_birth'
          ? <div key={key}><label className="mb-1.5 block text-sm font-medium text-content-muted">Date of birth</label><CustomDatePicker value={value} includeTime={false} onChange={(next) => setTraveller((current) => ({ ...current, date_of_birth: next }))} /></div>
          : <input key={key} value={value} onChange={(event) => setTraveller((current) => ({ ...current, [key]: event.target.value }))} placeholder={key.replaceAll('_', ' ')} className={inputClass} />)}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={traveller.is_primary} onChange={(event) => setTraveller((current) => ({ ...current, is_primary: event.target.checked }))} />Primary traveller</label>
      </form>
    </Modal>
    <ConfirmDeleteModal isOpen={Boolean(travellerDeleteTarget)} onClose={() => setTravellerDeleteTarget(null)} onConfirm={deleteTraveller} itemLabel={travellerDeleteTarget?.full_name || 'this traveller'} title="Delete traveller" message="This traveller will be removed from the booking." />
    </>
  );
};

export default BookingDetails;
