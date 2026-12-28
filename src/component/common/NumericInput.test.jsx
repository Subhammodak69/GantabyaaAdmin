import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import NumericInput from './NumericInput';

describe('NumericInput', () => {
  it('uses a text field and strips non-numeric characters from integer values', () => {
    const onValueChange = jest.fn();
    render(<NumericInput aria-label="Quantity" value="" onValueChange={onValueChange} />);

    const input = screen.getByRole('textbox', { name: 'Quantity' });
    fireEvent.change(input, { target: { value: '12a.3' } });

    expect(input.type).toBe('text');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(onValueChange).toHaveBeenCalledWith('123');
  });

  it('preserves decimal input and validates min, max, and step constraints', () => {
    const { rerender } = render(
      <NumericInput aria-label="Amount" min="1" max="5" step="0.5" value="1.2" onValueChange={jest.fn()} />,
    );
    const input = screen.getByRole('textbox', { name: 'Amount' });

    expect(input.getAttribute('inputmode')).toBe('decimal');
    expect(input.checkValidity()).toBe(false);

    rerender(
      <NumericInput aria-label="Amount" min="1" max="5" step="0.5" value="2.5" onValueChange={jest.fn()} />,
    );
    expect(input.checkValidity()).toBe(true);

    rerender(
      <NumericInput aria-label="Amount" min="1" max="5" step="0.5" value="5.5" onValueChange={jest.fn()} />,
    );
    expect(input.checkValidity()).toBe(false);
  });
});
