import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PhoneInput from './PhoneInput';
import { ThemeProvider } from '../../context/ThemeContext';

const renderWithTheme = (element) => render(
  <ThemeProvider>{element}</ThemeProvider>,
);

const ControlledPhoneInput = ({ initialValue = '' }) => {
  const [value, setValue] = useState(initialValue);

  return (
    <form>
      <label htmlFor="phone">Phone</label>
      <PhoneInput id="phone" label="Phone" value={value} onChange={setValue} />
    </form>
  );
};

describe('PhoneInput', () => {
  it('defaults to +91 and emits a country-prefixed value with exactly ten digits', () => {
    const onChange = jest.fn();
    renderWithTheme(
      <PhoneInput
        id="phone"
        label="Phone"
        value=""
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('combobox', { name: 'Phone country code' })).toBeTruthy();
    expect(screen.getByText('+91')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Phone, 10 digits' }), {
      target: { value: '98765abc432109' },
    });

    expect(onChange).toHaveBeenLastCalledWith('+91 9876543210');
    expect(screen.getByRole('textbox', { name: 'Phone, 10 digits' }).value).toBe('9876543210');
  });

  it('filters country codes when the searchable selector receives input', () => {
    renderWithTheme(<PhoneInput id="phone" label="Phone" onChange={jest.fn()} />);
    const countryCode = screen.getByRole('combobox', { name: 'Phone country code' });

    fireEvent.focus(countryCode);
    fireEvent.change(countryCode, { target: { value: '44' } });

    expect(screen.getByRole('option', { name: '+44' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: '+1' })).toBeNull();
  });

  it('keeps ten local digits when the country code changes and parses international values', () => {
    const { unmount } = renderWithTheme(<ControlledPhoneInput initialValue="+44 1234567890" />);
    const localNumber = screen.getByRole('textbox', { name: 'Phone, 10 digits' });
    const countryCode = screen.getByRole('combobox', { name: 'Phone country code' });

    expect(screen.getByText('+44')).toBeTruthy();
    expect(localNumber.value).toBe('1234567890');

    fireEvent.keyDown(countryCode, { key: 'ArrowDown', code: 'ArrowDown' });
    fireEvent.click(screen.getByText('+91'));
    expect(localNumber.value).toBe('1234567890');
    expect(screen.getByText('+91')).toBeTruthy();

    unmount();
    renderWithTheme(<ControlledPhoneInput initialValue="9876543210" />);
    expect(screen.getByText('+91')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Phone, 10 digits' }).value).toBe('9876543210');
  });

  it('rejects incomplete required numbers through native form validation', () => {
    renderWithTheme(
      <form>
        <PhoneInput id="phone" label="Phone" value="123456789" required onChange={jest.fn()} />
      </form>,
    );

    expect(screen.getByRole('textbox', { name: 'Phone, 10 digits' }).checkValidity()).toBe(false);
  });
});
