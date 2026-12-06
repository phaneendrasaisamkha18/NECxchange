import React from 'react';

const baseInputClass =
  'w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-[#18181B] placeholder:text-[#94A3B8] hover:border-[#B8B4A8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052] focus-visible:border-[#163052] disabled:bg-[#F2F0EA] disabled:text-[#475569] disabled:hover:border-[#DCD9D0]';

export function FormField({ id, label, required, error, helper, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-[13px] font-semibold text-[#18181B]">
          {label}
          {required && <span className="ml-0.5 text-[#B91C1C]">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : helper ? (
        <p className="text-xs leading-snug text-[#475569]">{helper}</p>
      ) : null}
    </div>
  );
}

export function TextInput({ id, label, required, error, helper, className = '', ...props }) {
  return (
    <FormField id={id} label={label} required={required} error={error} helper={helper}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${baseInputClass} ${
          error ? 'border-[#B91C1C]' : 'border-[#DCD9D0]'
        } ${className}`}
        {...props}
      />
    </FormField>
  );
}

export function SelectInput({
  id,
  label,
  required,
  error,
  helper,
  options = [],
  placeholder,
  className = '',
  ...props
}) {
  return (
    <FormField id={id} label={label} required={required} error={error} helper={helper}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${baseInputClass} ${
          error ? 'border-[#B91C1C]' : 'border-[#DCD9D0]'
        } ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const value = typeof opt === 'string' ? opt : (opt.value ?? opt.id);
          const text = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </FormField>
  );
}

export function TextAreaInput({
  id,
  label,
  required,
  error,
  helper,
  rows = 3,
  className = '',
  ...props
}) {
  return (
    <FormField id={id} label={label} required={required} error={error} helper={helper}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${baseInputClass} ${
          error ? 'border-[#B91C1C]' : 'border-[#DCD9D0]'
        } ${className}`}
        {...props}
      />
    </FormField>
  );
}
