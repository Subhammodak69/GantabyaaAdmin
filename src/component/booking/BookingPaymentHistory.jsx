import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { apiCall, handleApiError } from '../../utils/apiCall';

const PAGE_SIZE = 20;

const formatPaymentAmount = (amount, currency) => {
  const formattedAmount = Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency === 'INR' || !currency ? '₹' : `${currency} `}${formattedAmount}`;
};

const formatPaymentDate = (value) => {
  if (!value) return 'Not provided';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

const statusClass = (status) => {
  if (status === 'COMPLETED' || status === 'SUCCESS') {
    return 'bg-success-soft text-success';
  }
  if (status === 'PENDING' || status === 'PROCESSING') {
    return 'bg-warning-soft text-warning';
  }
  if (status === 'FAILED' || status === 'CANCELLED' || status === 'REFUNDED') {
    return 'bg-danger-soft text-danger';
  }
  return 'bg-surface-muted text-content-muted';
};

const BookingPaymentHistory = ({
  bookingId,
  onRefreshBooking,
  onDownloadInvoice,
  invoiceDownloading = false,
  onDownloadPaymentReceipt,
  downloadingPaymentId = null,
}) => {
  const [payments, setPayments] = useState([]);
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadPayments = async () => {
      setLoading(true);
      setError('');
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
      });

      try {
        const response = await apiCall(
          `/api/v1/admin/bookings/${bookingId}/payments?${params}`,
          'GET',
          null,
          {},
          { signal: controller.signal },
        );
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload?.message || payload?.detail || 'Unable to load booking payments');
        }
        if (!Array.isArray(payload?.data)) {
          throw new Error('The booking payments response was invalid.');
        }
        const pagination = payload?.pagination || {};
        const count = Number(pagination.total_items ?? payload.data.length);
        const pageCount = Number(pagination.total_pages ?? Math.ceil(count / PAGE_SIZE));
        if (active) {
          setPayments(payload.data);
          setTotalItems(Number.isFinite(count) ? count : payload.data.length);
          setTotalPages(Number.isFinite(pageCount) ? pageCount : 0);
        }
      } catch (loadError) {
        if (loadError?.name === 'AbortError') return;
        if (active) {
          setPayments([]);
          setTotalItems(0);
          setTotalPages(0);
          setError(loadError?.message || 'Unable to load booking payments.');
          handleApiError(loadError, 'Unable to load booking payments');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPayments();
    return () => {
      active = false;
      controller.abort();
    };
  }, [bookingId, page, refreshKey]);

  const firstItem = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, totalItems);

  return (
    <section aria-labelledby="booking-payment-history-heading" className="border rounded-2xl border-border bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="booking-payment-history-heading" className="text-sm font-bold text-content">
            Payment history
          </h3>
          <p className="mt-1 text-xs text-content-subtle">
            All payments recorded against this booking.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onDownloadInvoice}
            disabled={invoiceDownloading}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-inverse disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {invoiceDownloading ? 'Preparing invoice...' : 'Download invoice'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRefreshKey((value) => value + 1);
              onRefreshBooking?.();
            }}
            disabled={loading}
            className="border inline-flex items-center gap-2 rounded-lg border-border px-3 py-2 text-xs font-semibold text-content-muted disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div role="status" aria-live="polite" aria-busy="true" className="space-y-3 py-4">
          <span className="sr-only">Loading payment history...</span>
          {[0, 1, 2].map((item) => (
            <div key={item} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-muted p-4 sm:grid-cols-4">
              {[0, 1, 2, 3].map((cell) => (
                <div key={cell} className="h-4 animate-pulse rounded bg-border" />
              ))}
            </div>
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="border rounded-xl border-danger bg-danger-soft p-4 text-sm text-danger">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            className="mt-2 font-semibold underline"
          >
            Try again
          </button>
        </div>
      ) : payments.length === 0 ? (
        <p className="border rounded-xl border-dashed border-border px-4 py-8 text-center text-sm text-content-subtle">
          No payments have been recorded for this booking.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead>
                <tr className="text-[10px] font-semibold uppercase tracking-wide text-content-subtle">
                  <th scope="col" className="whitespace-nowrap py-3 pr-4">Date</th>
                  <th scope="col" className="whitespace-nowrap py-3 pr-4">Amount</th>
                  <th scope="col" className="whitespace-nowrap py-3 pr-4">Method</th>
                  <th scope="col" className="whitespace-nowrap py-3 pr-4">Status</th>
                  <th scope="col" className="whitespace-nowrap py-3 pr-4">Transaction ID</th>
                  <th scope="col" className="min-w-40 py-3">Notes</th>
                  <th scope="col" className="whitespace-nowrap py-3 pl-4">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((payment) => (
                  <tr key={payment.id} className="align-top text-content-muted">
                    <td className="whitespace-nowrap py-3 pr-4">{formatPaymentDate(payment.paid_at)}</td>
                    <td className="whitespace-nowrap py-3 pr-4 font-semibold text-content">
                      {formatPaymentAmount(payment.amount, payment.currency)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">{String(payment.payment_method || 'Not provided').replace(/_/g, ' ')}</td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${statusClass(payment.status)}`}>
                        {payment.status || 'Unknown'}
                      </span>
                    </td>
                    <td className="max-w-48 break-all py-3 pr-4 font-mono text-[10px]">{payment.transaction_id || '—'}</td>
                    <td className="min-w-40 whitespace-pre-wrap py-3">{payment.notes || '—'}</td>
                    <td className="whitespace-nowrap py-3 pl-4">
                      <button
                        type="button"
                        onClick={() => onDownloadPaymentReceipt?.(payment)}
                        disabled={
                          !['COMPLETED', 'SUCCESS'].includes(payment.status)
                          || !onDownloadPaymentReceipt
                          || downloadingPaymentId !== null
                        }
                        aria-label={`Download receipt for payment-${String(payment.id).replace(/^payment-/, '')}`}
                        title={
                          ['COMPLETED', 'SUCCESS'].includes(payment.status)
                            ? 'Download payment receipt'
                            : 'Receipt available only for completed payments'
                        }
                        className="border inline-flex items-center gap-1 rounded-md border-border px-2 py-1.5 text-[10px] font-semibold text-content-muted disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingPaymentId === payment.id ? 'Preparing...' : 'Download'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-xs text-content-subtle">
                Showing {firstItem}–{lastItem} of {totalItems}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                  disabled={loading || page <= 1}
                  className="border rounded-lg border-border px-3 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs text-content-subtle">Page {page} of {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage((currentPage) => Math.min(totalPages, currentPage + 1))}
                  disabled={loading || page >= totalPages}
                  className="border rounded-lg border-border px-3 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default BookingPaymentHistory;
