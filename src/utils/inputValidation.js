export const sanitizeNumericInput = (value) => String(value).replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

export const sanitizeIntegerInput = (value) => String(value).replace(/\D/g, '');
