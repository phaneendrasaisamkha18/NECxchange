import React from 'react';

const baseInputClass =
  'w-full rounded-md border bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] hover:border-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C5C] focus-visible:border-[#0F4C5C] disabled:bg-[#F1F5F9] disabled:text-[#64748B] disabled:hover:border-[#CBD5E1]';

export function FormField({ id, label, required, error, helper, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-[13px] font-medium text-[#0F172A]">
          {label}
          {required && <span className="text-[#B91C1C] ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : helper ? (
        <p className="text-xs text-[#64748B] leading-snug">{helper}</p>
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
          error ? 'border-[#B91C1C]' : 'border-[#CBD5E1]'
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
          error ? 'border-[#B91C1C]' : 'border-[#CBD5E1]'
        } ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const value = typeof opt === 'string' ? opt : opt.value ?? opt.id;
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

export function TextAreaInput({ id, label, required, error, helper, rows = 3, className = '', ...props }) {
  return (
    <FormField id={id} label={label} required={required} error={error} helper={helper}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${baseInputClass} ${
          error ? 'border-[#B91C1C]' : 'border-[#CBD5E1]'
        } ${className}`}
        {...props}
      />
    </FormField>
  );
}
