import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Modal from './Modal';

const TypingModal = () => {
  const [value, setValue] = useState('');
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Edit customer">
      <label htmlFor="customer-name">Name</label>
      <input
        id="customer-name"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </Modal>
  );
};

describe('Modal', () => {
  it('keeps focus in the edited field when its parent rerenders', () => {
    render(<TypingModal />);

    const input = screen.getByRole('textbox', { name: 'Name' });
    input.focus();
    fireEvent.change(input, { target: { value: 'A' } });

    expect(input.value).toBe('A');
    expect(document.activeElement).toBe(input);
  });
});
