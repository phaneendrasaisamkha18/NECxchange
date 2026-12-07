/**
 * @file 3-step student passkey recovery workflow using verified Reg ID, phone, and OTP.
 * @description Coordinates step navigation and validation cleanly over modular ResetStepForms.
 * @module @necxchange/frontend/ui/screens/ForgotPasskeyScreen
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import {
  PASSKEY_MIN_LENGTH,
  RESET_REDIRECT_DELAY_MS,
  RESET_STEP_PASSWORD,
  RESET_STEP_VERIFY,
} from '../../lib/constants.js';
import * as services from '../../services';
import { PortalTrustStrip } from '../components/PortalTrustStrip.jsx';
import { PublicShell } from '../components/PublicShell.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import {
  ResetStepPasswordForm,
  ResetStepRequestForm,
  ResetStepVerifyForm,
} from './auth/ResetStepForms.jsx';

/**
 * Validates new and confirmed passkeys before saving.
 * @param {string} next - Entered passkey.
 * @param {string} confirm - Confirmation input.
 * @returns {string} Validation error or empty string.
 */
function validateNewPasskeys(next, confirm) {
  if (next.length < PASSKEY_MIN_LENGTH) {
    return `New passkey must be at least ${PASSKEY_MIN_LENGTH} characters.`;
  }
  if (next !== confirm) {
    return 'Passkeys do not match.';
  }
  return '';
}

function useResetAsyncRunner() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const runAsync = async (fn) => {
    setError('');
    setLoading(true);
    const res = await fn();
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
    }
    return res;
  };
  return { error, setError, loading, runAsync };
}

/**
 * Encapsulates multi-step passkey reset submission state.
 * @returns {object} Step state and submit handlers.
 */
function useResetPasskeyController() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [regId, setRegId] = useState('');
  const [phone, setPhone] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPasskey, setNewPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const { error, setError, loading, runAsync } = useResetAsyncRunner();

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    const res = await runAsync(() => services.requestOtpForReset({ regId, phone }));
    if (res.ok) {
      setDemoOtp(res.data.otp);
      setStep(RESET_STEP_VERIFY);
    }
  };
  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    const res = await runAsync(() => services.verifyResetOtp({ regId, otp: otpInput }));
    if (res.ok) {
      setStep(RESET_STEP_PASSWORD);
    }
  };
  const handleResetPasskey = async (event) => {
    event.preventDefault();
    const msg = validateNewPasskeys(newPasskey, confirmPasskey);
    if (msg) {
      return setError(msg);
    }
    const res = await runAsync(() => services.resetPasskey({ regId, otp: otpInput, newPasskey }));
    if (res.ok) {
      setSuccessMsg('Passkey updated successfully. Redirecting to Sign In...');
      window.setTimeout(() => navigate('/login'), RESET_REDIRECT_DELAY_MS);
    }
    return undefined;
  };
  const fields = {
    step,
    setStep,
    regId,
    setRegId,
    phone,
    setPhone,
    demoOtp,
    otpInput,
    setOtpInput,
    newPasskey,
    setNewPasskey,
    confirmPasskey,
    setConfirmPasskey,
    error,
    setError,
    successMsg,
    loading,
  };
  return { ...fields, handleRequestOtp, handleVerifyOtp, handleResetPasskey };
}

/**
 * Selects the matching step form view for step 1, 2, or 3.
 * @param {object} props - Reset controller state.
 * @returns {JSX.Element} Active step form panel.
 */
function ActiveResetForm(props) {
  const { ctrl } = props;
  if (ctrl.step === RESET_STEP_VERIFY) {
    return (
      <ResetStepVerifyForm
        demoOtp={ctrl.demoOtp}
        otpInput={ctrl.otpInput}
        loading={ctrl.loading}
        onOtpChange={ctrl.setOtpInput}
        onBack={() => ctrl.setStep(1)}
        onSubmit={ctrl.handleVerifyOtp}
      />
    );
  }
  if (ctrl.step === RESET_STEP_PASSWORD) {
    return (
      <ResetStepPasswordForm
        newPasskey={ctrl.newPasskey}
        confirmPasskey={ctrl.confirmPasskey}
        loading={ctrl.loading}
        onNewChange={ctrl.setNewPasskey}
        onConfirmChange={ctrl.setConfirmPasskey}
        onSubmit={ctrl.handleResetPasskey}
      />
    );
  }
  return (
    <ResetStepRequestForm
      regId={ctrl.regId}
      phone={ctrl.phone}
      loading={ctrl.loading}
      onRegIdChange={ctrl.setRegId}
      onPhoneChange={ctrl.setPhone}
      onSubmit={ctrl.handleRequestOtp}
    />
  );
}

/**
 * Passkey Reset Screen orchestrating the 3-step OTP recovery flow.
 * @returns {JSX.Element} Accessible passkey reset screen.
 */
export function ForgotPasskeyScreen() {
  const ctrl = useResetPasskeyController();
  const backLink = (
    <Link
      to="/login"
      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-teal hover:underline"
    >
      <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      Back to Sign In
    </Link>
  );

  return (
    <PublicShell
      title="Reset Passkey"
      brandSubtitle="Narayana Engineering College, Nellore · Campus Welfare"
      headerRight={backLink}
    >
      <div className="space-y-5">
        <PortalTrustStrip />
        <div className="card-surface mx-auto max-w-md space-y-4 border-t-[3px] border-t-navy p-6">
          <div className="flex items-center gap-3 border-b border-hairline pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold text-ink">Reset Passkey</h1>
              <p className="font-mono text-xs text-slate">
                STEP {ctrl.step} OF {RESET_STEP_PASSWORD} · VERIFY REG&apos;D ID &amp; PHONE
              </p>
            </div>
          </div>
          <ToastBanner type="error" message={ctrl.error} onDismiss={() => ctrl.setError('')} />
          <ToastBanner type="success" message={ctrl.successMsg} />
          <ActiveResetForm ctrl={ctrl} />
        </div>
      </div>
    </PublicShell>
  );
}
