import { useEffect, useRef } from 'react';
import { sanitizeIntegerInput, sanitizeNumericInput } from '../../utils/inputValidation';

const getValidationMessage = (value, min, max, step) => {
  if (!value) return '';

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 'Enter a valid number.';

  const minimum = min === undefined || min === '' ? null : Number(min);
  const maximum = max === undefined || max === '' ? null : Number(max);

  if (minimum !== null && numericValue < minimum) {
    return `Enter a number greater than or equal to ${minimum}.`;
  }
  if (maximum !== null && numericValue > maximum) {
    return `Enter a number less than or equal to ${maximum}.`;
  }

  if (step !== 'any') {
    const stepValue = Number(step);
    const stepBase = minimum ?? 0;
    const stepsFromBase = (numericValue - stepBase) / stepValue;
    if (Math.abs(stepsFromBase - Math.round(stepsFromBase)) > 1e-8) {
      return `Enter a number in increments of ${step}.`;
    }
  }

  return '';
};

const NumericInput = ({
  value = '',
  onValueChange,
  min,
  max,
  step = '1',
  className = '',
  ...inputProps
}) => {
  const inputRef = useRef(null);
  const stringValue = value === null || value === undefined ? '' : String(value);
  const allowsDecimals = step === 'any' || Number(step) % 1 !== 0;

  useEffect(() => {
    inputRef.current?.setCustomValidity(getValidationMessage(stringValue, min, max, step));
  }, [stringValue, min, max, step]);

  const handleChange = (event) => {
    const nextValue = allowsDecimals
      ? sanitizeNumericInput(event.target.value)
      : sanitizeIntegerInput(event.target.value);
    onValueChange(nextValue);
  };

  return (
    <input
      {...inputProps}
      ref={inputRef}
      type="text"
      inputMode={allowsDecimals ? 'decimal' : 'numeric'}
      pattern={allowsDecimals ? '(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)' : '[0-9]+'}
      value={stringValue}
      onChange={handleChange}
      className={`${className} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas`.trim()}
    />
  );
};

export default NumericInput;
