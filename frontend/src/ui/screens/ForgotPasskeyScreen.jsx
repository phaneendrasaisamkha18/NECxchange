import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import * as services from '../../services';
import { normalizePhone, normalizeRegId } from '../../lib/format';
import { BrandLogo } from '../components/BrandLogo';
import { PortalTrustStrip } from '../components/PortalTrustStrip';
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
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <BrandLogo subtitle="Narayana Engineering College, Nellore · Campus Welfare" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Back to Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 py-6">
        <PortalTrustStrip />

        <div className="card-surface mx-auto max-w-md space-y-4 border-t-[3px] border-t-navy p-6">
          <div className="flex items-center gap-3 border-b border-hairline pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold text-ink">Reset Passkey</h1>
              <p className="font-mono text-xs text-slate">
                STEP {step} OF 3 · VERIFY REG&apos;D ID &amp; PHONE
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
                maxLength={10}
                className="font-mono"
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
                maxLength={4}
                placeholder="1234"
                className="text-center font-mono text-lg font-medium tracking-[0.35em]"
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
      </main>
    </div>
  );
}
