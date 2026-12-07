/**
 * @file Step 3 campus meet-up location and senior Reg ID / Hall Ticket verification section.
 * @description Split cleanly into small components under 60 lines each.
 * @module @necxchange/frontend/ui/screens/sell/SellVerificationSection
 */

import { Lock } from 'lucide-react';
import {
  BLOCKS,
  MEETUP_SPOTS,
  MEETUP_TIMES,
  PHONE_LENGTH,
  REG_ID_REQUIRED_LENGTH,
} from '../../../lib/constants.js';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from '../../../lib/format.js';
import { SelectInput, TextInput } from '../../components/FormField.jsx';
import { SellStepHeading } from './SellDetailsAndPhotoSections.jsx';

/**
 * Renders meet-up spot dropdown and preferred time datalist inputs.
 * @param {object} props - Form state, field errors, and field update handler.
 * @returns {JSX.Element} Meet-up location inputs grid.
 */
function MeetupLocationInputs(props) {
  const { form, errors, onUpdate } = props;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <SelectInput
        id="sell-spot"
        label="Campus Meet-up Spot"
        required
        value={form.meetUpSpot}
        onChange={(event) => onUpdate('meetUpSpot', event.target.value)}
        options={MEETUP_SPOTS}
        helper="Revealed only to locked buyer"
        error={errors.meetUpSpot}
      />
      <TextInput
        id="sell-time"
        label="Preferred Time Window"
        required
        list="meetup-time-presets"
        value={form.meetUpTime}
        onChange={(event) => onUpdate('meetUpTime', event.target.value)}
        helper="e.g. 12:45 PM - 01:15 PM"
        error={errors.meetUpTime}
      />
      <datalist id="meetup-time-presets">
        {MEETUP_TIMES.map((timeStr) => (
          <option key={timeStr} value={timeStr} />
        ))}
      </datalist>
    </div>
  );
}

/**
 * Renders Registration ID and Hall Ticket verification inputs cleanly.
 * @param {object} props - Form state, user Reg ID, lock flag, errors, and updater.
 * @returns {JSX.Element} Two-column student verification fields.
 */
function SellerIdentityInputs(props) {
  const { form, userRegId, isHallTicketLocked, errors, onUpdate } = props;
  const lockHelper = isHallTicketLocked ? (
    <span className="inline-flex items-center gap-1 text-emerald">
      <Lock className="h-3 w-3" aria-hidden="true" />
      Verified &amp; locked to your account
    </span>
  ) : (
    'Locks permanently after first listing.'
  );

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextInput
        id="sell-regid"
        label={`Verify Your Registration ID (${REG_ID_REQUIRED_LENGTH} chars)`}
        required
        maxLength={REG_ID_REQUIRED_LENGTH}
        className="font-mono tracking-wide"
        value={form.sellerRegId}
        onChange={(event) => onUpdate('sellerRegId', normalizeRegId(event.target.value))}
        helper={`Must match your account (${userRegId})`}
        error={errors.sellerRegId}
      />
      <TextInput
        id="sell-hallticket"
        label="Hall Ticket No. (Senior Verification)"
        required
        disabled={isHallTicketLocked}
        placeholder="e.g. 22711A0501"
        className="font-mono tracking-wide"
        value={form.hallTicketNo}
        onChange={(event) => onUpdate('hallTicketNo', normalizeHallTicket(event.target.value))}
        helper={lockHelper}
        error={errors.hallTicketNo}
      />
    </div>
  );
}

/**
 * Renders private contact phone and campus classroom fields.
 * @param {object} props - Form state, validation errors, and updater.
 * @returns {JSX.Element} Three-column phone and classroom grid.
 */
function SellerRoomInputs(props) {
  const { form, errors, onUpdate } = props;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <TextInput
        id="sell-phone"
        label={`Private Phone (${PHONE_LENGTH} digits)`}
        required
        inputMode="numeric"
        maxLength={PHONE_LENGTH}
        className="font-mono"
        value={form.sellerPhone}
        onChange={(event) => onUpdate('sellerPhone', normalizePhone(event.target.value))}
        error={errors.sellerPhone}
      />
      <SelectInput
        id="sell-block"
        label="Block"
        required
        value={form.sellerBlock}
        onChange={(event) => onUpdate('sellerBlock', event.target.value)}
        options={BLOCKS}
        error={errors.sellerBlock}
      />
      <div className="grid grid-cols-2 gap-2">
        <TextInput
          id="sell-classno"
          label="Class No."
          required
          value={form.sellerClassNo}
          onChange={(event) => onUpdate('sellerClassNo', event.target.value)}
          error={errors.sellerClassNo}
        />
        <TextInput
          id="sell-section"
          label="Sec"
          required
          value={form.sellerSection}
          onChange={(event) => onUpdate('sellerSection', event.target.value.toUpperCase())}
          error={errors.sellerSection}
        />
      </div>
    </div>
  );
}

/**
 * Renders Registration ID, Hall Ticket, Phone, and Campus Room fields.
 * @param {object} props - Form values, user Reg ID, lock flag, errors, and updater.
 * @returns {JSX.Element} Verification fields container.
 */
function SeniorVerificationInputs(props) {
  return (
    <>
      <SellerIdentityInputs
        form={props.form}
        userRegId={props.userRegId}
        isHallTicketLocked={props.isHallTicketLocked}
        errors={props.errors}
        onUpdate={props.onUpdate}
      />
      <SellerRoomInputs form={props.form} errors={props.errors} onUpdate={props.onUpdate} />
    </>
  );
}

/**
 * Renders Step 3: Campus meet-up spot/time and senior Reg ID + Hall Ticket verification fields.
 * @param {object} props - Form state, account user Reg ID, lock flag, errors, and updater.
 * @returns {JSX.Element} Meet-up and seller verification fieldset.
 */
export function SellMeetupVerificationSection(props) {
  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <SellStepHeading
        number="03"
        title="Campus Meet-up & Senior Verification"
        subtitle="Phone, classroom, and meet-up spot stay private until you lock buyer #1."
      />
      <MeetupLocationInputs form={props.form} errors={props.errors} onUpdate={props.onUpdate} />
      <SeniorVerificationInputs
        form={props.form}
        userRegId={props.userRegId}
        isHallTicketLocked={props.isHallTicketLocked}
        errors={props.errors}
        onUpdate={props.onUpdate}
      />
    </div>
  );
}
