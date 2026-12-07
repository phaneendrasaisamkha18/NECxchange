/**
 * @file Roster-locked student sign-up subcomponents (verification badge and locked demographic fields).
 * @description Keeps SignUpScreen modular, readable, and strictly compliant with function size limits.
 * @module @necxchange/frontend/ui/screens/auth/SignUpFieldsSection
 */

import { BadgeCheck, Lock } from 'lucide-react';
import {
  ACADEMIC_YEARS,
  BLOCKS,
  BRANCHES,
  GENDERS,
  HALL_TICKET_MIN_LENGTH,
  PHONE_LENGTH,
  REG_ID_REQUIRED_LENGTH,
} from '../../../lib/constants.js';
import { normalizeHallTicket, normalizePhone } from '../../../lib/format.js';
import { SelectInput, TextInput } from '../../components/FormField.jsx';

/**
 * Renders green roster-verification confirmation bar when a 12-char Reg ID matches the NEC roster.
 * @param {object} props - Checked state and matched roster record.
 * @returns {JSX.Element | null} Confirmation banner or null when unmatched.
 */
function RosterLookupBadge(props) {
  const { checked, entry } = props;
  if (!checked || !entry) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald bg-emerald-tint px-3.5 py-2.5 text-sm text-emerald"
    >
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <BadgeCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Roster Verified: {entry.regId}</span>
      </span>
      <span className="font-mono text-xs font-medium">
        {entry.gender} · {entry.year} Yr · {entry.branch} (Locked)
      </span>
    </div>
  );
}

/**
 * Renders the top identity inputs (Reg ID, Phone, Roster badge, Full Name, Passkey).
 * @param {object} props - Form values, errors, and field update handlers.
 * @returns {JSX.Element} Top sign-up field group.
 */
export function SignUpIdentityFields(props) {
  const { form, errors, rosterChecked, rosterEntry, onRegIdChange, onFieldChange } = props;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextInput
          id="signup-regid"
          label={`Registration ID (${REG_ID_REQUIRED_LENGTH} characters)`}
          required
          maxLength={REG_ID_REQUIRED_LENGTH}
          placeholder="e.g. 24NEC0000591"
          className="font-mono tracking-wide"
          value={form.regId}
          onChange={(event) => onRegIdChange(event.target.value)}
          helper={`Must match NEC Roster (${form.regId.length}/${REG_ID_REQUIRED_LENGTH})`}
          error={errors.regId}
        />
        <TextInput
          id="signup-phone"
          label={`Mobile Number (${PHONE_LENGTH} digits)`}
          required
          inputMode="numeric"
          maxLength={PHONE_LENGTH}
          placeholder="9848012345"
          className="font-mono"
          value={form.phone}
          onChange={(event) => onFieldChange('phone', normalizePhone(event.target.value))}
          helper={`${PHONE_LENGTH} digits (${form.phone.length}/${PHONE_LENGTH})`}
          error={errors.phone}
        />
      </div>

      <RosterLookupBadge checked={rosterChecked} entry={rosterEntry} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextInput
          id="signup-name"
          label="Full Name"
          required
          placeholder="Your full name"
          value={form.fullName}
          onChange={(event) => onFieldChange('fullName', event.target.value)}
          error={errors.fullName}
        />
        <TextInput
          id="signup-passkey"
          label="Passkey"
          type="password"
          required
          placeholder="Min 6 characters"
          value={form.passkey}
          onChange={(event) => onFieldChange('passkey', event.target.value)}
          error={errors.passkey}
        />
      </div>
    </div>
  );
}

/**
 * Renders roster-locked Gender Portal, Academic Year, and Branch dropdowns.
 * @param {object} props - Form state, errors, and change handler.
 * @returns {JSX.Element} Locked academic fields grid.
 */
function RosterLockedGrid(props) {
  const { form, errors, onFieldChange } = props;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-slate">
        <Lock className="h-3.5 w-3.5 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <span>Roster-Locked Fields (Auto-Filled from Reg&apos;d ID)</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectInput
          id="signup-gender"
          label="Gender Portal"
          required
          disabled
          placeholder="Locked until Reg'd ID"
          value={form.gender}
          onChange={(event) => onFieldChange('gender', event.target.value)}
          options={GENDERS}
          error={errors.gender}
        />
        <SelectInput
          id="signup-year"
          label="Academic Year"
          required
          disabled
          placeholder="Locked until Reg'd ID"
          value={form.year}
          onChange={(event) => onFieldChange('year', event.target.value)}
          options={ACADEMIC_YEARS.map((yr) => ({ value: yr, label: `${yr} Year` }))}
          error={errors.year}
        />
        <SelectInput
          id="signup-branch"
          label="Branch"
          required
          disabled
          placeholder="Locked until Reg'd ID"
          value={form.branch}
          onChange={(event) => onFieldChange('branch', event.target.value)}
          options={BRANCHES}
          error={errors.branch}
        />
      </div>
    </div>
  );
}

/**
 * Renders the roster-locked fields and editable classroom/Hall Ticket inputs.
 * @param {object} props - Form state, field validation errors, and change handler.
 * @returns {JSX.Element} Academic & campus location fields block.
 */
export function SignUpCampusFields(props) {
  const { form, errors, onFieldChange } = props;

  return (
    <div className="space-y-4">
      <RosterLockedGrid form={form} errors={errors} onFieldChange={onFieldChange} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectInput
          id="signup-block"
          label="Block"
          required
          value={form.block}
          onChange={(event) => onFieldChange('block', event.target.value)}
          options={BLOCKS}
          error={errors.block}
        />
        <TextInput
          id="signup-classno"
          label="Class No."
          required
          placeholder="e.g. 204"
          value={form.classNo}
          onChange={(event) => onFieldChange('classNo', event.target.value)}
          error={errors.classNo}
        />
        <TextInput
          id="signup-section"
          label="Section"
          required
          placeholder="e.g. A"
          value={form.section}
          onChange={(event) => onFieldChange('section', event.target.value.toUpperCase())}
          error={errors.section}
        />
      </div>

      <TextInput
        id="signup-hallticket"
        label="Hall Ticket No. (Optional)"
        placeholder="e.g. 23711A0501"
        minLength={HALL_TICKET_MIN_LENGTH}
        className="font-mono tracking-wide"
        value={form.hallTicketNo}
        onChange={(event) => onFieldChange('hallTicketNo', normalizeHallTicket(event.target.value))}
        helper="If left blank now, you will be asked once when posting your first listing, then it locks."
        error={errors.hallTicketNo}
      />
    </div>
  );
}
