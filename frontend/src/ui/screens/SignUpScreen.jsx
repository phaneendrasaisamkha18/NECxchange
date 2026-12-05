import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, UserPlus } from 'lucide-react';
import { ACADEMIC_YEARS, BLOCKS, BRANCHES, GENDERS } from '../../lib/constants';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from '../../lib/format';
import { validateSignUpForm } from '../../lib/validation';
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
    gender: 'Male',
    year: '1st',
    branch: 'CSE',
    block: 'A-Block',
    classNo: '',
    section: '',
    hallTicketNo: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-[#DCD9D0]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3">
            <BrandLogo subtitle="Narayana Engineering College, Nellore · Campus Welfare" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163052] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Back to Sign In
            </Link>
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] text-xs font-semibold text-[#18181B] hover:bg-[#E7E4DC]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-5">
        <PortalTrustStrip />

        <div className="max-w-2xl mx-auto card-surface border-t-[3px] border-t-[#163052] p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-[#DCD9D0]">
            <div className="w-10 h-10 rounded-lg bg-[#EDF2F7] border border-[#C7D3E3] text-[#163052] flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#18181B]">
                Create Student Account
              </h1>
              <p className="text-xs text-[#475569] mt-0.5">
                One account per student. 12-char Registration ID and 10-digit phone must be unique.
              </p>
            </div>
          </div>

          {serverError && (
            <ToastBanner type="error" message={serverError} onDismiss={() => setServerError('')} />
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                id="signup-regid"
                label="Registration ID (12 characters)"
                required
                maxLength={12}
                placeholder="e.g. 24NEC0000512"
                className="font-mono tracking-wide"
                value={form.regId}
                onChange={(e) => updateField('regId', normalizeRegId(e.target.value))}
                helper={`12 characters only (${form.regId.length}/12)`}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectInput
                id="signup-gender"
                label="Gender Portal"
                required
                value={form.gender}
                onChange={(e) => updateField('gender', e.target.value)}
                options={GENDERS}
                error={errors.gender}
              />
              <SelectInput
                id="signup-year"
                label="Academic Year"
                required
                value={form.year}
                onChange={(e) => updateField('year', e.target.value)}
                options={ACADEMIC_YEARS.map((y) => ({ value: y, label: `${y} Year` }))}
                error={errors.year}
              />
              <SelectInput
                id="signup-branch"
                label="Branch"
                required
                value={form.branch}
                onChange={(e) => updateField('branch', e.target.value)}
                options={BRANCHES}
                error={errors.branch}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
