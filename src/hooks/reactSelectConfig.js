export const getReactSelectStyles = (theme = 'light') => {
  const colors = {
    controlBg: 'rgb(var(--color-surface-muted))',
    controlBorder: 'rgb(var(--color-border))',
    controlBorderHover: 'rgb(var(--color-border-strong))',
    controlText: 'rgb(var(--color-content))',
    placeholder: 'rgb(var(--color-content-subtle))',
    menuBg: 'rgb(var(--color-surface))',
    menuBorder: 'rgb(var(--color-border))',
    optionText: 'rgb(var(--color-content-muted))',
    optionFocused: 'rgb(var(--color-primary-soft))',
    optionSelected: 'rgb(var(--color-primary))',
    optionSelectedText: 'rgb(var(--color-primary-contrast))',
    multiBg: 'rgb(var(--color-primary-soft))',
    multiText: 'rgb(var(--color-primary))',
  };

  return {
  control: (provided, state) => {
    return {
      ...provided,
      width: '100%',
      minWidth: 0,
      backgroundColor: colors.controlBg,
      borderColor: state.isFocused ? 'rgb(var(--color-primary))' : colors.controlBorder,
      borderRadius: '0.75rem',
      boxShadow: state.isFocused ? '0 0 0 4px rgb(var(--color-primary) / 0.12)' : 'none',
      '&:hover': {
        borderColor: state.isFocused ? 'rgb(var(--color-primary))' : colors.controlBorderHover,
      },
      minHeight: '40px',
      height: '40px',
      fontSize: '0.875rem',
      lineHeight: 1.25,
      transition: 'border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease',
    };
  },
  option: (provided, state) => {
    return {
      ...provided,
      minWidth: 0,
      whiteSpace: 'normal',
      overflowWrap: 'anywhere',
      wordBreak: 'break-word',
      width: 'calc(100% - 0.5rem)',
      margin: '0 0.25rem',
      borderRadius: '0.375rem',
      backgroundColor: state.isSelected 
        ? colors.optionSelected
        : state.isFocused 
          ? colors.optionFocused
          : colors.menuBg,
      color: state.isSelected ? colors.optionSelectedText : colors.optionText,
      cursor: 'pointer',
      fontSize: '0.875rem',
      fontWeight: state.isSelected ? 600 : 500,
      '&:active': {
        backgroundColor: state.isSelected ? colors.optionSelected : colors.optionFocused,
      }
    };
  },
  menu: (provided) => {
    return {
      ...provided,
      backgroundColor: colors.menuBg,
      maxWidth: 'calc(100vw - 1rem)',
      boxSizing: 'border-box',
      borderRadius: '0.5rem',
      boxShadow: '0 18px 40px rgb(var(--color-canvas) / 0.18)',
      zIndex: 9999,
      border: `1px solid ${colors.menuBorder}`,
      overflow: 'hidden',
    };
  },
  menuPortal: base => ({ ...base, maxWidth: 'calc(100vw - 1rem)', zIndex: 9999 }),
  singleValue: (provided) => {
    return {
      ...provided,
      minWidth: 0,
      maxWidth: 'calc(100% - 8px)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      color: colors.controlText,
      fontSize: '0.875em'
    };
  },
  input: (provided) => ({
    ...provided,
    color: colors.controlText,
    fontSize: '0.875em',
    margin: 0,
    minWidth: 0,
  }),
  placeholder: (provided) => ({
    ...provided,
    color: colors.placeholder,
  }),
  multiValue: (provided) => ({
    ...provided,
    backgroundColor: colors.multiBg,
    borderRadius: '0.5rem',
  }),
  multiValueLabel: (provided) => ({
    ...provided,
    color: colors.multiText,
    fontWeight: 600,
  }),
  valueContainer: (provided) => ({
    ...provided,
    height: '100%',
    padding: '0 0.75rem',
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'hidden',
    flexWrap: 'nowrap',
    display: 'flex',
    alignItems: 'center',
  }),
  indicatorsContainer: (provided) => ({
    ...provided,
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
  }),
  indicatorSeparator: () => ({
    display: 'none'
  }),
  dropdownIndicator: (provided) => {
    return {
      ...provided,
      color: colors.placeholder,
      padding: '0 0.5em',
      '&:hover': {
        color: 'rgb(var(--color-content-muted))',
      }
    };
  },
  clearIndicator: (provided) => {
    return {
      ...provided,
      color: colors.placeholder,
      padding: '0 0.5em',
      '&:hover': {
        color: 'rgb(var(--color-content))',
      }
    };
  }
};
};

export const reactSelectStyles = getReactSelectStyles();

export const getReactSelectMenuProps = () => ({
  menuPortalTarget: typeof document !== 'undefined' ? document.body : null,
  menuPosition: "fixed",
  menuPlacement: "auto",
});
