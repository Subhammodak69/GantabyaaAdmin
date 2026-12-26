import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BookingPaymentHistory from './BookingPaymentHistory';
import { apiCall, handleApiError } from '../../utils/apiCall';

jest.mock('../../utils/apiCall', () => ({
  apiCall: jest.fn(),
  handleApiError: jest.fn(),
}));

const response = (body, ok = true) => ({
  ok,
  json: async () => body,
});

const makePayment = (index) => ({
  id: `payment-${index}`,
  amount: '1000.00',
  currency: 'INR',
  payment_method: 'BANK_TRANSFER',
  status: 'COMPLETED',
  transaction_id: `bank-ref-${index}`,
  paid_at: '2026-12-01T10:30:00Z',
  notes: index === 1 ? 'Advance deposit' : `Installment ${index}`,
});

describe('BookingPaymentHistory', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads a booking-specific payment history and pages through all payments', async () => {
    apiCall.mockImplementation((path) => {
      const page = Number(new URLSearchParams(path.split('?')[1]).get('page'));
      if (page === 1) {
        return Promise.resolve(response({
          data: Array.from({ length: 20 }, (_, index) => makePayment(index + 1)),
          pagination: { current_page: 1, page_size: 20, total_items: 21, total_pages: 2 },
        }));
      }
      return Promise.resolve(response({
        data: [makePayment(21)],
        pagination: { current_page: 2, page_size: 20, total_items: 21, total_pages: 2 },
      }));
    });

    render(<BookingPaymentHistory bookingId="booking-123" />);

    expect(await screen.findByText('Advance deposit')).toBeTruthy();
    expect(screen.getAllByText('BANK TRANSFER')).toHaveLength(20);
    expect(screen.getByText('bank-ref-1')).toBeTruthy();
    expect(apiCall.mock.calls.some(([path, method]) => (
      path === '/api/v1/admin/bookings/booking-123/payments?page=1&page_size=20' && method === 'GET'
    ))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Installment 21')).toBeTruthy();
    expect(screen.getByText('Page 2 of 2')).toBeTruthy();
    await waitFor(() => expect(apiCall.mock.calls.some(([path, method]) => (
      path === '/api/v1/admin/bookings/booking-123/payments?page=2&page_size=20' && method === 'GET'
    ))).toBe(true));
  });

  it('shows an actionable error and recovers when the request is retried', async () => {
    apiCall
      .mockRejectedValueOnce(new Error('Payments service unavailable'))
      .mockResolvedValueOnce(response({
        data: [makePayment(1)],
        pagination: { current_page: 1, page_size: 20, total_items: 1, total_pages: 1 },
      }));

    render(<BookingPaymentHistory bookingId="booking-123" />);

    expect((await screen.findByRole('alert')).textContent).toContain('Payments service unavailable');
    expect(handleApiError).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Advance deposit')).toBeTruthy();
  });

  it('offers invoice download from the payment history panel', async () => {
    const downloadInvoice = jest.fn();
    apiCall.mockResolvedValue(response({
      data: [],
      pagination: { current_page: 1, page_size: 20, total_items: 0, total_pages: 0 },
    }));

    render(<BookingPaymentHistory bookingId="booking-123" onDownloadInvoice={downloadInvoice} />);

    expect(await screen.findByText('No payments have been recorded for this booking.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download invoice' }));

    expect(downloadInvoice).toHaveBeenCalledTimes(1);
  });

  it('offers individual receipts only for completed payments', async () => {
    const downloadPaymentReceipt = jest.fn();
    apiCall.mockResolvedValue(response({
      data: [
        makePayment(1),
        { ...makePayment(2), status: 'PENDING' },
      ],
      pagination: { current_page: 1, page_size: 20, total_items: 2, total_pages: 1 },
    }));

    render(
      <BookingPaymentHistory
        bookingId="booking-123"
        onDownloadPaymentReceipt={downloadPaymentReceipt}
      />,
    );

    const completedReceipt = await screen.findByRole('button', {
      name: 'Download receipt for payment payment-1',
    });
    const pendingReceipt = screen.getByRole('button', {
      name: 'Download receipt for payment payment-2',
    });
    expect(completedReceipt.disabled).toBe(false);
    expect(pendingReceipt.disabled).toBe(true);

    fireEvent.click(completedReceipt);
    expect(downloadPaymentReceipt).toHaveBeenCalledWith(expect.objectContaining({
      id: 'payment-1',
    }));
  });
});
