/**
 * @file 3-step form components for student passkey recovery (request OTP, verify OTP, new passkey).
 * @description Separated from ForgotPasskeyScreen to keep every component well under 60 lines.
 * @module @necxchange/frontend/ui/screens/auth/ResetStepForms
 */

import {
  OTP_DIGIT_COUNT,
  PASSKEY_MIN_LENGTH,
  PHONE_LENGTH,
  REG_ID_REQUIRED_LENGTH,
} from '../../../lib/constants.js';
import { normalizePhone, normalizeRegId } from '../../../lib/format.js';
import { Button } from '../../components/Button.jsx';
import { TextInput } from '../../components/FormField.jsx';

/**
 * Renders Step 1 form: request a 4-digit OTP with Reg ID and phone number.
 * @param {object} props - Input values, loading state, and callbacks.
 * @returns {JSX.Element} Step 1 form element.
 */
export function ResetStepRequestForm(props) {
  const { regId, phone, loading, onRegIdChange, onPhoneChange, onSubmit } = props;
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <TextInput
        id="reset-regid"
        label={`Registration ID (${REG_ID_REQUIRED_LENGTH} characters)`}
        required
        maxLength={REG_ID_REQUIRED_LENGTH}
        placeholder="e.g. 22NEC0000501"
        className="font-mono tracking-wide"
        value={regId}
        onChange={(event) => onRegIdChange(normalizeRegId(event.target.value))}
        helper={`${REG_ID_REQUIRED_LENGTH} characters only (${regId.length}/${REG_ID_REQUIRED_LENGTH})`}
      />
      <TextInput
        id="reset-phone"
        label={`Registered ${PHONE_LENGTH}-Digit Phone`}
        required
        inputMode="numeric"
        maxLength={PHONE_LENGTH}
        className="font-mono"
        placeholder="9848011001"
        value={phone}
        onChange={(event) => onPhoneChange(normalizePhone(event.target.value))}
      />
      <Button type="submit" size="lg" fullWidth loading={loading}>
        Send 4-Digit Reset OTP
      </Button>
    </form>
  );
}

/**
 * Renders Step 2 form: verify the generated 4-digit reset OTP.
 * @param {object} props - Prototype OTP preview, entered OTP, loading state, and callbacks.
 * @returns {JSX.Element} Step 2 verification form.
 */
export function ResetStepVerifyForm(props) {
  const { demoOtp, otpInput, loading, onOtpChange, onBack, onSubmit } = props;
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-lg border border-amber bg-amber-tint p-3.5 text-sm text-amber">
        <span>
          <strong>Prototype OTP:</strong> Enter this code
        </span>
        <span className="rounded border border-amber bg-white px-2.5 py-1 font-mono text-lg font-medium tracking-[0.25em] text-ink">
          {demoOtp}
        </span>
      </div>
      <TextInput
        id="reset-otp"
        label="Enter 4-Digit OTP"
        required
        inputMode="numeric"
        maxLength={OTP_DIGIT_COUNT}
        placeholder="1234"
        className="text-center font-mono text-lg font-medium tracking-[0.35em]"
        value={otpInput}
        onChange={(event) =>
          onOtpChange(event.target.value.replace(/\D/g, '').slice(0, OTP_DIGIT_COUNT))
        }
      />
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onBack} disabled={loading}>
          Back
        </Button>
        <Button type="submit" fullWidth loading={loading}>
          Verify OTP
        </Button>
      </div>
    </form>
  );
}

/**
 * Renders Step 3 form: save the new passkey.
 * @param {object} props - Password states, loading flag, and submit callback.
 * @returns {JSX.Element} Step 3 passkey form.
 */
export function ResetStepPasswordForm(props) {
  const { newPasskey, confirmPasskey, loading, onNewChange, onConfirmChange, onSubmit } = props;
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <TextInput
        id="reset-new-passkey"
        label="New Passkey"
        type="password"
        required
        placeholder={`Minimum ${PASSKEY_MIN_LENGTH} characters`}
        value={newPasskey}
        onChange={(event) => onNewChange(event.target.value)}
      />
      <TextInput
        id="reset-confirm-passkey"
        label="Confirm New Passkey"
        type="password"
        required
        placeholder="Re-enter passkey"
        value={confirmPasskey}
        onChange={(event) => onConfirmChange(event.target.value)}
      />
      <Button type="submit" size="lg" fullWidth loading={loading}>
        Save New Passkey
      </Button>
    </form>
  );
}
