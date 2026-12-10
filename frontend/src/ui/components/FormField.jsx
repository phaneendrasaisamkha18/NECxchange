/**
 * @file Accessible form field wrappers and native input controls.
 * @description Supports FormField wrapping, inline label/error props, SelectInput options arrays, and >=44px controls.
 * @module @necxchange/frontend/ui/components/FormField
 */

import { TEXTAREA_DEFAULT_ROWS } from '../../lib/constants.js';

const INPUT_BASE =
  'w-full min-h-[44px] rounded-lg border border-rule-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-slate-muted focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal disabled:cursor-not-allowed disabled:bg-paper disabled:text-slate';

/**
 * Builds the aria-describedby attribute id cleanly without nested ternaries.
 * @param {string} id - Control HTML id.
 * @param {string | undefined} error - Validation error string.
 * @param {string | undefined} helper - Helper text string.
 * @param {string | undefined} extra - Fallback caller-provided id.
 * @returns {string | undefined} Element id referenced by screen readers.
 */
function buildDescribedBy(id, error, helper, extra) {
  if (error) {
    return `${id}-error`;
  }
  if (helper) {
    return `${id}-helper`;
  }
  return extra;
}

/**
 * Renders the helper or validation error line below a form control.
 * @param {object} props - Message configuration.
 * @returns {JSX.Element | null} Helper or alert element.
 */
function FieldMessage(props) {
  const { id, helper, error } = props;
  if (error) {
    return (
      <p id={`${id}-error`} role="alert" className="text-sm font-medium text-crimson">
        {error}
      </p>
    );
  }
  if (helper) {
    return (
      <p id={`${id}-helper`} className="text-sm text-slate">
        {helper}
      </p>
    );
  }
  return null;
}

/**
 * Wraps a form input with a bound label, required indicator, and accessible error/helper linkage.
 * @param {object} props - Field container properties.
 * @returns {JSX.Element} Labelled form field block.
 */
export function FormField(props) {
  const { id, label, required = false, helper, error, className = '', children } = props;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-sm font-semibold text-ink-2">
          {label}
          {required && (
            <span className="ml-1 text-crimson" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      <FieldMessage id={id} helper={helper} error={error} />
    </div>
  );
}

/**
 * Wraps a native control in FormField automatically when inline label or error props are passed.
 * @param {object} props - Wrapper metadata.
 * @param {JSX.Element} control - Rendered input/select/textarea element.
 * @returns {JSX.Element} Wrapped or bare control.
 */
function maybeWrapField(props, control) {
  const { id, label, required, helper, error } = props;
  if (!label && !helper && !error) {
    return control;
  }
  return (
    <FormField id={id} label={label} required={required} helper={helper} error={error}>
      {control}
    </FormField>
  );
}

/**
 * Renders option elements cleanly from an options array (strings or { value, label }).
 * @param {Array<string | object> | undefined} options - Option items.
 * @param {string | undefined} placeholder - Optional empty-value placeholder option.
 * @param {*} children - Fallback JSX children when options array is omitted.
 * @returns {*} Renderable option nodes.
 */
function renderSelectOptions(options, placeholder, children) {
  if (!Array.isArray(options)) {
    return children;
  }
  return (
    <>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((opt) => {
        const val = typeof opt === 'string' ? opt : opt.value;
        const text = typeof opt === 'string' ? opt : opt.label;
        return (
          <option key={val} value={val}>
            {text}
          </option>
        );
      })}
    </>
  );
}

/**
 * Renders an accessible single-line text input with >=44px tap height.
 * @param {object} props - Native input props plus optional label, helper, and error state.
 * @returns {JSX.Element} HTML input element optionally wrapped in FormField.
 */
export function TextInput(props) {
  const {
    label: _label,
    required: _required,
    helper,
    error,
    className = '',
    id,
    helperId,
    ...rest
  } = props;
  const describedBy = buildDescribedBy(id, error, helper, helperId);
  const borderClass = error ? 'border-crimson focus:border-crimson' : '';

  return maybeWrapField(
    props,
    <input
      id={id}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy}
      className={`${INPUT_BASE} ${borderClass} ${className}`}
      {...rest}
    />
  );
}

/**
 * Renders an accessible select dropdown with >=44px tap height and optional options prop.
 * @param {object} props - Native select props plus optional label, options array, placeholder, and error state.
 * @returns {JSX.Element} HTML select element optionally wrapped in FormField.
 */
export function SelectInput(props) {
  const {
    label: _label,
    required: _required,
    helper,
    error,
    options,
    placeholder,
    className = '',
    id,
    children,
    ...rest
  } = props;
  const describedBy = buildDescribedBy(id, error, helper, undefined);
  const borderClass = error ? 'border-crimson focus:border-crimson' : '';

  return maybeWrapField(
    props,
    <select
      id={id}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy}
      className={`${INPUT_BASE} ${borderClass} ${className}`}
      {...rest}
    >
      {renderSelectOptions(options, placeholder, children)}
    </select>
  );
}

/**
 * Renders an accessible multiline textarea input.
 * @param {object} props - Native textarea props plus optional label, helper, and error state.
 * @returns {JSX.Element} HTML textarea element optionally wrapped in FormField.
 */
export function TextAreaInput(props) {
  const {
    label: _label,
    required: _required,
    helper,
    error,
    className = '',
    id,
    rows = TEXTAREA_DEFAULT_ROWS,
    ...rest
  } = props;
  const describedBy = buildDescribedBy(id, error, helper, undefined);
  const borderClass = error ? 'border-crimson focus:border-crimson' : '';

  return maybeWrapField(
    props,
    <textarea
      id={id}
      rows={rows}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy}
      className={`${INPUT_BASE} min-h-[88px] py-2.5 ${borderClass} ${className}`}
      {...rest}
    />
  );
}
