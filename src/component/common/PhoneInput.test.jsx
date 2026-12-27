import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PhoneInput from './PhoneInput';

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
    render(
      <PhoneInput
        id="phone"
        label="Phone"
        value=""
        onChange={onChange}
      />,
    );

    expect(screen.getByLabelText('Phone country code').value).toBe('+91');
    fireEvent.change(screen.getByRole('textbox', { name: 'Phone, 10 digits' }), {
      target: { value: '98765abc432109' },
    });

    expect(onChange).toHaveBeenLastCalledWith('+91 9876543210');
    expect(screen.getByRole('textbox', { name: 'Phone, 10 digits' }).value).toBe('9876543210');
  });

  it('keeps ten local digits when the country code changes and parses international values', () => {
    const { unmount } = render(<ControlledPhoneInput initialValue="+44 1234567890" />);
    const localNumber = screen.getByRole('textbox', { name: 'Phone, 10 digits' });
    const countryCode = screen.getByLabelText('Phone country code');

    expect(countryCode.value).toBe('+44');
    expect(localNumber.value).toBe('1234567890');

    fireEvent.change(countryCode, { target: { value: '+91' } });
    expect(localNumber.value).toBe('1234567890');

    unmount();
    render(<ControlledPhoneInput initialValue="9876543210" />);
    expect(screen.getByLabelText('Phone country code').value).toBe('+91');
    expect(screen.getByRole('textbox', { name: 'Phone, 10 digits' }).value).toBe('9876543210');
  });

  it('rejects incomplete required numbers through native form validation', () => {
    render(
      <form>
        <PhoneInput id="phone" label="Phone" value="123456789" required onChange={jest.fn()} />
      </form>,
    );

    expect(screen.getByRole('textbox', { name: 'Phone, 10 digits' }).checkValidity()).toBe(false);
  });
});
