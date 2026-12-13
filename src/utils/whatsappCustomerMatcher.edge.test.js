import { findWhatsappCustomerMatch } from './whatsappCustomerMatcher';

describe('WhatsApp customer matching edge cases', () => {
  test('deduplicates repeated customer IDs', () => {
    const customer = { id: 'customer-1', email: 'customer@example.com' };
    expect(findWhatsappCustomerMatch([customer, customer], {
      email: 'customer@example.com',
      phone: '',
    })).toEqual({ customer, ambiguous: false });
  });

  test('returns ambiguous when multiple customers share a phone suffix', () => {
    const customers = [
      { id: 'customer-1', mobile: '919876543210' },
      { id: 'customer-2', mobile: '+91 98765-43210' },
    ];
    expect(findWhatsappCustomerMatch(customers, {
      email: '',
      phone: '9876543210',
    })).toEqual({ customer: null, ambiguous: true });
  });
});
