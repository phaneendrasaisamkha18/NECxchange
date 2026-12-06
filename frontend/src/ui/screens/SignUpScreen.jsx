import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { ACADEMIC_YEARS, BLOCKS, BRANCHES, GENDERS } from '../../lib/constants';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from '../../lib/format';
import { validateSignUpForm } from '../../lib/validation';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { PortalTrustStrip } from '../components/PortalTrustStrip';
import { Button } from '../components/Button';
import { SelectInput, TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';

export function SignUpScreen() {
  const { signUp } = useApp();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    regId: '',
    phone: '',
    passkey: '',
    fullName: '',
    gender: '',
    year: '',
    branch: '',
    block: 'A-Block',
    classNo: '',
    section: '',
    hallTicketNo: '',
  });
  const [rosterEntry, setRosterEntry] = useState(null);
  const [rosterChecked, setRosterChecked] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegIdChange = async (rawValue) => {
    const clean = normalizeRegId(rawValue);
    setForm((prev) => ({
      ...prev,
      regId: clean,
      ...(clean.length !== 12 ? { gender: '', year: '', branch: '' } : {}),
    }));
    if (errors.regId) {
      setErrors((prev) => ({ ...prev, regId: '' }));
    }

    if (clean.length !== 12) {
      setRosterEntry(null);
      setRosterChecked(false);
      return;
    }

    const res = await services.lookupRosterByRegId(clean);
    const entry = res.ok ? res.data.entry : null;
    setRosterChecked(true);
    setRosterEntry(entry);
    if (entry) {
      setForm((prev) =>
        prev.regId === clean
          ? { ...prev, gender: entry.gender, year: entry.year, branch: entry.branch }
          : prev
      );
      setErrors((prev) => ({ ...prev, regId: '', gender: '', year: '', branch: '' }));
    } else {
      setForm((prev) =>
        prev.regId === clean ? { ...prev, gender: '', year: '', branch: '' } : prev
      );
      setErrors((prev) => ({
        ...prev,
        regId: 'Registration ID is not on the NEC Student Roster. Contact Faculty Admin.',
      }));
    }
  };

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rosterEntry) {
      setErrors((prev) => ({
        ...prev,
        regId:
          form.regId.length === 12
            ? 'Registration ID is not on the NEC Student Roster. Contact Faculty Admin.'
            : 'Enter a valid 12-character Registration ID listed on the NEC Roster.',
      }));
      return;
    }

    const validationErrors = validateSignUpForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setServerError('');
    const res = await signUp(form);
    setSubmitting(false);

    if (!res.ok) {
      if (res.data?.errors) {
        setErrors(res.data.errors);
      }
      setServerError(res.error);
      return;
    }
    navigate('/hub');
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
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Back to Sign In
            </Link>
            <Link
              to="/admin"
              className="hidden items-center gap-1.5 rounded-lg border border-rule-strong bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-vellum sm:inline-flex"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 text-navy"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 py-6">
        <PortalTrustStrip />

        <div className="card-surface mx-auto max-w-2xl space-y-5 border-t-[3px] border-t-navy p-6 sm:p-7">
          <div className="flex items-center gap-3 border-b border-hairline pb-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
              <UserPlus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-ink">Create Student Account</h1>
              <p className="mt-0.5 text-sm text-slate">
                Roster-verified registration. Enter your 12-char Reg&apos;d ID to auto-fill and lock
                portal, year, and branch.
              </p>
            </div>
          </div>

          {serverError && (
            <ToastBanner type="error" message={serverError} onDismiss={() => setServerError('')} />
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextInput
                id="signup-regid"
                label="Registration ID (12 characters)"
                required
                maxLength={12}
                placeholder="e.g. 24NEC0000591"
                className="font-mono tracking-wide"
                value={form.regId}
                onChange={(e) => handleRegIdChange(e.target.value)}
                helper={`Must match NEC Roster (${form.regId.length}/12)`}
                error={errors.regId}
              />
              <TextInput
                id="signup-phone"
                label="Mobile Number (10 digits)"
                required
                inputMode="numeric"
                maxLength={10}
                placeholder="9848012345"
                className="font-mono"
                value={form.phone}
                onChange={(e) => updateField('phone', normalizePhone(e.target.value))}
                helper={`10 digits (${form.phone.length}/10)`}
                error={errors.phone}
              />
            </div>

            {rosterChecked && rosterEntry && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald bg-emerald-tint px-3.5 py-2.5 text-sm text-emerald">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <BadgeCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Roster Verified: {rosterEntry.regId}</span>
                </span>
                <span className="font-mono text-xs font-medium">
                  {rosterEntry.gender} · {rosterEntry.year} Yr · {rosterEntry.branch} (Locked)
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextInput
                id="signup-name"
                label="Full Name"
                required
                placeholder="Your full name"
                value={form.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                error={errors.fullName}
              />
              <TextInput
                id="signup-passkey"
                label="Passkey"
                type="password"
                required
                placeholder="Min 6 characters"
                value={form.passkey}
                onChange={(e) => updateField('passkey', e.target.value)}
                error={errors.passkey}
              />
            </div>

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
                  onChange={(e) => updateField('gender', e.target.value)}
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
                  onChange={(e) => updateField('year', e.target.value)}
                  options={ACADEMIC_YEARS.map((y) => ({ value: y, label: `${y} Year` }))}
                  error={errors.year}
                />
                <SelectInput
                  id="signup-branch"
                  label="Branch"
                  required
                  disabled
                  placeholder="Locked until Reg'd ID"
                  value={form.branch}
                  onChange={(e) => updateField('branch', e.target.value)}
                  options={BRANCHES}
                  error={errors.branch}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SelectInput
                id="signup-block"
                label="Block"
                required
                value={form.block}
                onChange={(e) => updateField('block', e.target.value)}
                options={BLOCKS}
                error={errors.block}
              />
              <TextInput
                id="signup-classno"
                label="Class No."
                required
                placeholder="e.g. 204"
                value={form.classNo}
                onChange={(e) => updateField('classNo', e.target.value)}
                error={errors.classNo}
              />
              <TextInput
                id="signup-section"
                label="Section"
                required
                placeholder="e.g. A"
                value={form.section}
                onChange={(e) => updateField('section', e.target.value.toUpperCase())}
                error={errors.section}
              />
            </div>

            <TextInput
              id="signup-hallticket"
              label="Hall Ticket No. (Optional)"
              placeholder="e.g. 23711A0501"
              className="font-mono tracking-wide"
              value={form.hallTicketNo}
              onChange={(e) => updateField('hallTicketNo', normalizeHallTicket(e.target.value))}
              helper="If left blank now, you will be asked once when posting your first listing, then it locks."
              error={errors.hallTicketNo}
            />

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
              Create Account &amp; Enter Portal
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
