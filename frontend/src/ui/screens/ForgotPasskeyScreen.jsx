import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import * as services from '../../services';
import { normalizePhone, normalizeRegId } from '../../lib/format';
import { Button } from '../components/Button';
import { TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';

export function ForgotPasskeyScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [regId, setRegId] = useState('');
  const [phone, setPhone] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPasskey, setNewPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await services.requestOtpForReset({ regId, phone });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDemoOtp(res.data.otp);
    setStep(2);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await services.verifyResetOtp({ regId, otp: otpInput });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setStep(3);
  };

  const handleResetPasskey = async (e) => {
    e.preventDefault();
    setError('');
    if (newPasskey.length < 6) {
      setError('New passkey must be at least 6 characters.');
      return;
    }
    if (newPasskey !== confirmPasskey) {
      setError('Passkeys do not match.');
      return;
    }
    setLoading(true);
    const res = await services.resetPasskey({ regId, otp: otpInput, newPasskey });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSuccessMsg('Passkey updated successfully. Redirecting to Sign In...');
    setTimeout(() => navigate('/login'), 1200);
  };

  return (
    <div className="min-h-screen bg-[#EEF3F8] py-8 px-4">
      <div className="max-w-md mx-auto space-y-4">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Sign In
        </Link>

        <div className="card-surface border-t-4 border-t-[#D97706] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] flex items-center justify-center">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A]">Reset Passkey</h1>
              <p className="text-xs text-[#64748B]">
                Step {step} of 3 · Verify Reg&apos;d ID &amp; phone
              </p>
            </div>
          </div>

          {error && <ToastBanner type="error" message={error} onDismiss={() => setError('')} />}
          {successMsg && <ToastBanner type="success" message={successMsg} />}

          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <TextInput
                id="reset-regid"
                label="Registration ID (12 characters)"
                required
                maxLength={12}
                placeholder="e.g. 22NEC0000501"
                className="font-mono tracking-wide"
                value={regId}
                onChange={(e) => setRegId(normalizeRegId(e.target.value))}
                helper={`12 characters only (${regId.length}/12)`}
              />
              <TextInput
                id="reset-phone"
                label="Registered 10-Digit Phone"
                required
                inputMode="numeric"
                placeholder="9848011001"
                value={phone}
                onChange={(e) => setPhone(normalizePhone(e.target.value))}
              />
              <Button type="submit" size="lg" fullWidth loading={loading}>
                Send 4-Digit Reset OTP
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-md border border-[#FCD34D] bg-[#FEF3C7] p-3.5 text-xs text-[#92400E] flex items-center justify-between gap-2">
                <span>
                  <strong>Prototype OTP:</strong> Enter this code
                </span>
                <span className="font-mono font-bold text-base tracking-[0.25em] bg-white px-2.5 py-1 rounded border border-[#FCD34D]">
                  {demoOtp}
                </span>
              </div>
              <TextInput
                id="reset-otp"
                label="Enter 4-Digit OTP"
                required
                inputMode="numeric"
                maxLength={4}
                placeholder="1234"
                className="text-center font-mono text-lg font-bold tracking-[0.35em]"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep(1)} disabled={loading}>
                  Back
                </Button>
                <Button type="submit" fullWidth loading={loading}>
                  Verify OTP
                </Button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPasskey} className="space-y-4">
              <TextInput
                id="reset-new-passkey"
                label="New Passkey"
                type="password"
                required
                placeholder="Minimum 6 characters"
                value={newPasskey}
                onChange={(e) => setNewPasskey(e.target.value)}
              />
              <TextInput
                id="reset-confirm-passkey"
                label="Confirm New Passkey"
                type="password"
                required
                placeholder="Re-enter passkey"
                value={confirmPasskey}
                onChange={(e) => setConfirmPasskey(e.target.value)}
              />
              <Button type="submit" size="lg" fullWidth loading={loading}>
                Save New Passkey
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
