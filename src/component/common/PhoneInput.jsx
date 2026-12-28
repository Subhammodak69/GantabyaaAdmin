import { useEffect, useRef, useState } from 'react';
import SelectField from './SelectField';

const COUNTRY_CALLING_CODES = [
  '1', '7', '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49',
  '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86',
  '90', '91', '92', '93', '94', '95', '98',
  '211', '212', '213', '216', '218', '220', '221', '222', '223', '224', '225', '226', '227', '228', '229', '230', '231',
  '232', '233', '234', '235', '236', '237', '238', '239', '240', '241', '242', '243', '244', '245', '246', '247', '248',
  '249', '250', '251', '252', '253', '254', '255', '256', '257', '258', '260', '261', '262', '263', '264', '265', '266',
  '267', '268', '269', '290', '291', '297', '298', '299',
  '350', '351', '352', '353', '354', '355', '356', '357', '358', '359', '370', '371', '372', '373', '374', '375', '376',
  '377', '378', '380', '381', '382', '383', '385', '386', '387', '389', '420', '421', '423',
  '500', '501', '502', '503', '504', '505', '506', '507', '508', '509', '590', '591', '592', '593', '594', '595', '596',
  '597', '598', '599',
  '670', '672', '673', '674', '675', '676', '677', '678', '679', '680', '681', '682', '683', '685', '686', '687', '688',
  '689', '690', '691', '692',
  '850', '852', '853', '855', '856', '880', '886',
  '960', '961', '962', '963', '964', '965', '966', '967', '968', '970', '971', '972', '973', '974', '975', '976', '977',
  '992', '993', '994', '995', '996', '998',
].map((code) => `+${code}`);
const COUNTRY_CALLING_CODE_OPTIONS = COUNTRY_CALLING_CODES
  .map((code) => ({ value: code, label: code }));
const COUNTRY_CODE_SELECT_STYLES = {
  valueContainer: (provided) => ({
    ...provided,
    padding: '0 0.375rem',
  }),
  singleValue: (provided) => ({
    ...provided,
    maxWidth: 'none',
    overflow: 'visible',
    textOverflow: 'clip',
  }),
  dropdownIndicator: (provided) => ({
    ...provided,
    padding: '0 0.25rem',
  }),
};

const COUNTRY_CALLING_CODES_LONGEST_FIRST = [...COUNTRY_CALLING_CODES]
  .sort((left, right) => right.length - left.length || left.localeCompare(right));

const DEFAULT_COUNTRY_CODE = '+91';

const parsePhoneValue = (value) => {
  const original = String(value ?? '').trim();
  let digits = original.replace(/\D/g, '');
  const hasInternationalPrefix = original.startsWith('+') || original.startsWith('00');

  if (original.startsWith('00')) digits = digits.slice(2);

  const countryCode = COUNTRY_CALLING_CODES_LONGEST_FIRST.find((code) => {
    const prefix = code.slice(1);
    return digits.startsWith(prefix) && (
      hasInternationalPrefix || digits.length === prefix.length + 10
    );
  });

  if (countryCode) {
    return {
      countryCode,
      number: digits.slice(countryCode.length - 1),
    };
  }

  return { countryCode: DEFAULT_COUNTRY_CODE, number: digits };
};

const parseEditedNumber = (rawValue, currentCountryCode) => {
  const original = String(rawValue ?? '').trim();
  let digits = original.replace(/\D/g, '');
  const hasInternationalPrefix = original.startsWith('+') || original.startsWith('00');

  if (original.startsWith('00')) digits = digits.slice(2);

  if (hasInternationalPrefix || digits.length > 10) {
    const countryCode = COUNTRY_CALLING_CODES_LONGEST_FIRST.find((code) => {
      const prefix = code.slice(1);
      return digits.startsWith(prefix) && (
        hasInternationalPrefix || digits.length === prefix.length + 10
      );
    });

    if (countryCode) {
      return {
        countryCode,
        number: digits.slice(countryCode.length - 1, countryCode.length - 1 + 10),
      };
    }
  }

  return {
    countryCode: currentCountryCode,
    number: digits.slice(0, 10),
  };
};

const PhoneInput = ({
  id,
  label = 'Phone number',
  value = '',
  onChange,
  className = '',
  disabled = false,
  required = false,
  placeholder = '10-digit number',
  ...inputProps
}) => {
  const incomingValue = String(value ?? '');
  const lastEmittedValue = useRef(incomingValue);
  const [phone, setPhone] = useState(() => parsePhoneValue(incomingValue));

  useEffect(() => {
    if (incomingValue === lastEmittedValue.current) return;
    lastEmittedValue.current = incomingValue;
    setPhone(parsePhoneValue(incomingValue));
  }, [incomingValue]);

  const emitChange = (nextPhone) => {
    setPhone(nextPhone);
    const nextValue = nextPhone.number
      ? `${nextPhone.countryCode} ${nextPhone.number}`
      : '';
    lastEmittedValue.current = nextValue;
    onChange?.(nextValue);
  };

  return (
    <div className={`grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] gap-1.5 ${className}`.trim()}>
      <div className="min-w-0">
        <SelectField
          inputId={id ? `${id}-country-code` : undefined}
          aria-label={`${label} country code`}
          options={COUNTRY_CALLING_CODE_OPTIONS}
          value={COUNTRY_CALLING_CODE_OPTIONS.find((option) => option.value === phone.countryCode) || COUNTRY_CALLING_CODE_OPTIONS[0]}
          styles={COUNTRY_CODE_SELECT_STYLES}
          isDisabled={disabled}
          isSearchable
          menuPlacement="auto"
          onChange={(option) => emitChange({
            ...phone,
            countryCode: option?.value || DEFAULT_COUNTRY_CODE,
          })}
        />
      </div>
      <input
        {...inputProps}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="tel-national"
        value={phone.number}
        onChange={(event) => emitChange(parseEditedNumber(event.target.value, phone.countryCode))}
        maxLength={20}
        pattern="[0-9]{10}"
        title="Enter exactly 10 digits."
        aria-label={`${label}, 10 digits`}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        className="h-10 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-sm text-content-muted outline-none transition focus:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-60"
      />
    </div>
  );
};

export default PhoneInput;
