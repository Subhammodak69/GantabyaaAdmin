import React from 'react';
import { render, screen } from '@testing-library/react';
import PageSkeleton from './PageSkeleton';

describe('PageSkeleton', () => {
  it('renders dashboard-shaped loading content for the dashboard route', () => {
    const { container } = render(<PageSkeleton pathname="/dashboard" />);

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(20);
  });

  it('renders detail-shaped loading content for a customer route', () => {
    render(<PageSkeleton pathname="/customers/customer-123" />);

    expect(screen.getByRole('heading', { name: 'Customer details' })).toBeInTheDocument();
  });
});
