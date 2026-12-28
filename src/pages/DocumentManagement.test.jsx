import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DocumentManagement from './DocumentManagement';
import { apiCall } from '../utils/apiCall';

jest.mock('../utils/apiCall', () => ({
  apiCall: jest.fn(),
  handleApiError: jest.fn(),
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('../component/common/SelectField', () => ({
  __esModule: true,
  default: () => <select aria-label="Filter" />,
}));

jest.mock('../component/common/ManagementTable', () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock('../component/common/ActionMenu', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('../component/common/ConfirmDeleteModal', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('../component/common/MediaViewerModal', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('../component/common/Modal', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('../component/common/PaginationComponent', () => ({
  __esModule: true,
  default: () => null,
}));

const documents = [
  { id: 'passport', title: 'Passport', file_name: 'passport.pdf', is_active: true },
  { id: 'address', title: 'Address proof', file_name: 'address.pdf', is_active: true },
];

describe('DocumentManagement bulk selection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    apiCall.mockResolvedValue({
      ok: true,
      json: async () => ({
        data: documents,
        pagination: { total_items: documents.length, total_pages: 1, current_page: 1 },
      }),
    });
  });

  it('keeps row checkboxes hidden until enabled and supports select all, clear, and exit', async () => {
    render(<DocumentManagement />);

    expect(await screen.findByText('Passport')).toBeTruthy();
    await waitFor(() => expect(apiCall).toHaveBeenCalled());

    const modeSwitch = screen.getByRole('switch', { name: 'Bulk selection mode' });
    expect(modeSwitch.checked).toBe(false);
    expect(screen.queryByRole('checkbox', { name: 'Select Passport' })).toBeNull();

    fireEvent.click(modeSwitch);
    expect(screen.getByRole('checkbox', { name: 'Select Passport' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Select all on this page' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Select all on this page' }));
    expect(screen.getByRole('checkbox', { name: 'Select Passport' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Select Address proof' }).checked).toBe(true);
    expect(screen.getByText('2 selected')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.getByRole('checkbox', { name: 'Select Passport' }).checked).toBe(false);
    expect(screen.getByText('0 selected')).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Passport' }));
    expect(screen.getByRole('button', { name: 'Delete selected (1)' })).toBeTruthy();
    fireEvent.click(modeSwitch);

    expect(screen.queryByRole('checkbox', { name: 'Select Passport' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Select all on this page' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete selected (1)' })).toBeNull();
  });
});
