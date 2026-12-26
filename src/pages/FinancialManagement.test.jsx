import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
});
