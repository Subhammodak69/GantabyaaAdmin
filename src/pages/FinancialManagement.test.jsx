import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import FinancialManagement from './FinancialManagement';
import { apiCall } from '../utils/apiCall';

jest.mock('../utils/apiCall', () => ({
  apiCall: jest.fn(),
  handleApiError: jest.fn(),
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'STAFF' } }),
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('../component/common/Modal', () => ({
  __esModule: true,
  default: ({ isOpen, title, children, footer }) => (
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null
  ),
}));

jest.mock('../component/common/SelectField', () => ({
  __esModule: true,
  default: ({ options = [], value, onChange }) => (
    <select
      value={value?.value || ''}
      onChange={event => onChange(options.find(option => option.value === event.target.value) || null)}
    >
      <option value="">Select...</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  ),
}));

jest.mock('../component/common/ManagementTable', () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

const apiResponse = (data = []) => ({
  ok: true,
  json: async () => ({ data, pagination: { total_items: data.length, total_pages: 1 } }),
});

describe('FinancialManagement transaction flows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    apiCall.mockResolvedValue(apiResponse());
  });

  it('opens separate income and expense modals with the right fields', async () => {
    render(<FinancialManagement />);

    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      '/api/v1/admin/financial/transactions?page=1&page_size=20',
      'GET',
    ));

    fireEvent.click(screen.getByRole('button', { name: 'New income' }));
    expect(await screen.findByRole('dialog', { name: 'New income' })).toBeTruthy();
    expect(screen.getByLabelText('Income category')).toBeTruthy();
    expect(screen.queryByLabelText('Expense type')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'New expense' }));

    expect(await screen.findByRole('dialog', { name: 'New expense' })).toBeTruthy();
    expect(screen.getByLabelText('Expense type')).toBeTruthy();
    expect(screen.getByText('Vendor (optional)')).toBeTruthy();
    expect(screen.getByText('Hotel (optional)')).toBeTruthy();
    expect(screen.getByText('Vehicle (optional)')).toBeTruthy();
    expect(screen.getByText('Booking')).toBeTruthy();
    expect(screen.getByText('Customer')).toBeTruthy();
    expect(screen.getByText(/New expenses require admin approval/)).toBeTruthy();
  });

  it('shows a compact approved badge and reveals who approved the expense when clicked', async () => {
    apiCall.mockResolvedValue(apiResponse([{
      id: 'approved-expense',
      transaction_type: 'EXPENSE',
      expense_type: 'OFFICE_EXPENDITURE',
      expense_approval_status: 'APPROVED',
      approved_by_name: 'Asha Sen',
      status: 'COMPLETED',
      amount: '150.00',
      transaction_date: '2026-12-27',
      description: 'Office Expenditure',
    }]));

    render(<FinancialManagement />);

    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      '/api/v1/admin/financial/transactions?page=1&page_size=20',
      'GET',
    ));
    await act(async () => {
      await apiCall.mock.results[0].value;
    });
    expect(await screen.findByText('Office Expenditure')).toBeTruthy();
    const approvalBadge = await screen.findByRole('button', { name: 'APPROVED', exact: true });
    expect(screen.queryByText(/APPROVED approval/i)).toBeNull();
    expect(screen.queryByText('Approved by:')).toBeNull();

    fireEvent.click(approvalBadge);

    const approvalTooltip = await screen.findByRole('tooltip');
    expect(approvalTooltip.textContent).toContain('Approved by: Asha Sen');
    expect(approvalTooltip.className).toContain('absolute');
    expect(approvalBadge.getAttribute('aria-describedby')).toBe(approvalTooltip.id);
    expect(approvalBadge.getAttribute('aria-expanded')).toBe('true');

    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(approvalBadge.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows net expense totals while keeping reversal details in transaction history', async () => {
    apiCall.mockImplementation(endpoint => {
      if (endpoint.startsWith('/api/v1/admin/financial/reports?')) {
        const expenses = endpoint.includes('report_type=expenses');
        return apiResponse({
          rows: expenses
            ? [{
                id: 'net-payment',
                transaction_code: 'FT-NET-001',
                category: 'vendor_payment',
                amount: '12500.00',
                status: 'COMPLETED',
              }]
            : [],
          totals: expenses ? { expenses: '12500.00' } : { income: '0' },
        });
      }
      return apiResponse([]);
    });

    render(<FinancialManagement />);
    fireEvent.click(screen.getByRole('button', { name: 'Reports', exact: true }));
    fireEvent.click(await screen.findByRole('button', { name: 'Expenses', exact: true }));

    expect(await screen.findByText('Net expenses')).toBeTruthy();
    expect(screen.getAllByText(/12,500/)).toHaveLength(2);
    expect(screen.getByText(/Reversed vendor payments remain visible in transaction history/)).toBeTruthy();
    expect(screen.getByText('FT-NET-001')).toBeTruthy();
  });

  it('shows zero net expenses for a fully reversed vendor payment', async () => {
    apiCall.mockImplementation(endpoint => {
      if (endpoint.startsWith('/api/v1/admin/financial/reports?report_type=expenses')) {
        return apiResponse({
          rows: [],
          totals: { expenses: '0.00' },
        });
      }
      if (endpoint.startsWith('/api/v1/admin/financial/statistics')) {
        return apiResponse({ total_expenses: '0.00' });
      }
      return apiResponse([]);
    });

    render(<FinancialManagement />);
    fireEvent.click(screen.getByRole('button', { name: 'Reports', exact: true }));
    fireEvent.click(await screen.findByRole('button', { name: 'Expenses', exact: true }));

    expect(await screen.findByText('Net expenses')).toBeTruthy();
    expect(screen.getAllByText(/₹0|0\.00/).length).toBeGreaterThan(0);
  });
});
