import React from 'react';

const baseInputClass =
  'w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-ink placeholder:text-slate-muted hover:border-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:border-teal disabled:bg-paper disabled:text-slate disabled:border-slate-muted';

export function FormField({ id, label, required, error, helper, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-semibold text-ink">
          {label}
          {required && <span className="ml-0.5 text-crimson">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-crimson">
          {error}
        </p>
      ) : helper ? (
        <p className="text-sm leading-snug text-slate-muted">{helper}</p>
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
          error ? 'border-crimson' : 'border-slate-muted'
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
          error ? 'border-crimson' : 'border-slate-muted'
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
          error ? 'border-crimson' : 'border-slate-muted'
        } ${className}`}
        {...props}
      />
    </FormField>
  );
}
