/**
 * @file Roster-verified student registration screen with locked gender/year/branch fields.
 * @description Validates against uploaded campus roster, persists registration through AppContext, and announces errors.
 * @module @necxchange/frontend/ui/screens/SignUpScreen
 */

import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, UserPlus } from 'lucide-react';
import { REG_ID_REQUIRED_LENGTH } from '../../lib/constants.js';
import { normalizeRegId } from '../../lib/format.js';
import { validateSignUpForm } from '../../lib/validation.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { Button } from '../components/Button.jsx';
import { PortalTrustStrip } from '../components/PortalTrustStrip.jsx';
import { PublicShell } from '../components/PublicShell.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { SignUpCampusFields, SignUpIdentityFields } from './auth/SignUpFieldsSection.jsx';

const INITIAL_SIGNUP_FORM = {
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
};

/**
 * Removes a single field key immutably from an error dictionary using Map.
 * @param {object} prevErrors - Existing validation error dictionary.
 * @param {string} key - Field key to clear.
 * @returns {object} Updated error dictionary without dynamic property bracket assignment.
 */
function clearErrorKey(prevErrors, key) {
  const errMap = new Map(Object.entries(prevErrors));
  errMap.delete(key);
  return Object.fromEntries(errMap.entries());
}

/**
 * Renders top-right navigation links on SignUp header.
 * @returns {JSX.Element} Back to Sign In and Admin portal links.
 */
function SignUpHeaderLinks() {
  return (
    <div className="flex items-center gap-2">
      <Link
        to="/login"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        Back to Sign In
      </Link>
      <Link
        to="/admin"
        className="hidden min-h-[44px] items-center gap-1.5 rounded-lg border border-rule-strong bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy hover:bg-vellum sm:inline-flex"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <span>Admin</span>
      </Link>
    </div>
  );
}

/**
 * Builds the error message shown when a Reg ID is absent from the NEC Student Roster.
 * @param {string} regId - Normalized registration id string.
 * @returns {string} Clear remediation error message.
 */
function buildRosterMissingError(regId) {
  if (regId.length === REG_ID_REQUIRED_LENGTH) {
    return 'Registration ID is not on the NEC Student Roster. Contact Faculty Admin.';
  }
  return `Enter a valid ${REG_ID_REQUIRED_LENGTH}-character Registration ID listed on the NEC Roster.`;
}

/**
 * Renders the roster-locked student registration card header.
 * @returns {JSX.Element} Heading block with icon.
 */
function SignUpCardHeader() {
  return (
    <div className="flex items-center gap-3 border-b border-hairline pb-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
        <UserPlus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">Create Student Account</h1>
        <p className="mt-0.5 text-sm text-slate">
          Roster-verified registration. Enter your {REG_ID_REQUIRED_LENGTH}-char Reg&apos;d ID to
          auto-fill and lock portal, year, and branch.
        </p>
      </div>
    </div>
  );
}

/**
 * Validates roster lock and form inputs, calling focusErrors and returning true if ready to submit.
 * @param {object} params - Form state, roster entry, setter callbacks.
 * @returns {boolean} True when client validation passes.
 */
function validateBeforeSignUp(params) {
  const { form, rosterEntry, setErrors, focusErrors } = params;
  if (!rosterEntry) {
    setErrors((prev) => ({ ...prev, regId: buildRosterMissingError(form.regId) }));
    focusErrors();
    return false;
  }
  const validationErrors = validateSignUpForm(form);
  if (Object.keys(validationErrors).length > 0) {
    setErrors(validationErrors);
    focusErrors();
    return false;
  }
  return true;
}

/**
 * Executes account sign-up request and updates state/error focus cleanly.
 * @param {object} params - Form state, API function, callbacks, and navigation helper.
 * @returns {Promise<void>} Resolves once navigation or error state settles.
 */
async function executeSignUpSubmit(params) {
  const { form, signUp, setSubmitting, setServerError, setErrors, focusErrors, navigate } = params;
  setSubmitting(true);
  setServerError('');
  const res = await signUp(form);
  setSubmitting(false);
  if (!res.ok) {
    setErrors(res.data?.errors || {});
    setServerError(res.error);
    return focusErrors();
  }
  return navigate('/hub');
}

async function lookupAndApplyRoster(
  clean,
  { setRosterChecked, setRosterEntry, setForm, setErrors }
) {
  const res = await services.lookupRosterByRegId(clean);
  const entry = res.ok ? res.data.entry : null;
  setRosterChecked(true);
  setRosterEntry(entry);
  setForm((prev) =>
    prev.regId === clean
      ? {
          ...prev,
          gender: entry?.gender || '',
          year: entry?.year || '',
          branch: entry?.branch || '',
        }
      : prev
  );
  if (!entry) {
    setErrors((prev) => ({ ...prev, regId: buildRosterMissingError(clean) }));
  }
}

/**
 * Manages roster lookup, validation, and account submission state for SignUpScreen.
 * @param {object} errorBoxRef - Ref for shifting focus to validation error summary on submit.
 * @returns {object} Form state and event handlers.
 */
function useSignUpController(errorBoxRef) {
  const { signUp } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_SIGNUP_FORM);
  const [rosterEntry, setRosterEntry] = useState(null);
  const [rosterChecked, setRosterChecked] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const focusErrors = () => window.setTimeout(() => errorBoxRef.current?.focus(), 0);

  const handleRegIdChange = async (rawValue) => {
    const clean = normalizeRegId(rawValue);
    const resetLocked =
      clean.length !== REG_ID_REQUIRED_LENGTH ? { gender: '', year: '', branch: '' } : {};
    setForm((prev) => ({ ...prev, regId: clean, ...resetLocked }));
    setErrors((prev) => clearErrorKey(prev, 'regId'));
    if (clean.length !== REG_ID_REQUIRED_LENGTH) {
      setRosterEntry(null);
      return setRosterChecked(false);
    }
    return lookupAndApplyRoster(clean, { setRosterChecked, setRosterEntry, setForm, setErrors });
  };

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => clearErrorKey(prev, key));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validateBeforeSignUp({ form, rosterEntry, setErrors, focusErrors })) {
      return undefined;
    }
    return executeSignUpSubmit({
      form,
      signUp,
      setSubmitting,
      setServerError,
      setErrors,
      focusErrors,
      navigate,
    });
  };

  return {
    form,
    rosterEntry,
    rosterChecked,
    errors,
    serverError,
    setServerError,
    submitting,
    handleRegIdChange,
    handleFieldChange,
    handleSubmit,
  };
}

/**
 * Renders the complete student registration flow inside PublicShell.
 * @returns {JSX.Element} Sign-up view.
 */
export function SignUpScreen() {
  const errorBoxRef = useRef(null);
  const ctrl = useSignUpController(errorBoxRef);

  return (
    <PublicShell
      title="Create Student Account"
      brandSubtitle="Narayana Engineering College, Nellore · Campus Welfare"
      headerRight={<SignUpHeaderLinks />}
    >
      <div className="space-y-5">
        <PortalTrustStrip />
        <div className="card-surface mx-auto max-w-2xl space-y-5 border-t-[3px] border-t-navy p-6 sm:p-7">
          <SignUpCardHeader />
          <div ref={errorBoxRef} tabIndex={-1} className="focus:outline-none">
            <ToastBanner
              type="error"
              message={ctrl.serverError}
              onDismiss={() => ctrl.setServerError('')}
            />
          </div>
          <form onSubmit={ctrl.handleSubmit} className="space-y-4" noValidate>
            <SignUpIdentityFields
              form={ctrl.form}
              errors={ctrl.errors}
              rosterChecked={ctrl.rosterChecked}
              rosterEntry={ctrl.rosterEntry}
              onRegIdChange={ctrl.handleRegIdChange}
              onFieldChange={ctrl.handleFieldChange}
            />
            <SignUpCampusFields
              form={ctrl.form}
              errors={ctrl.errors}
              onFieldChange={ctrl.handleFieldChange}
            />
            <Button type="submit" variant="primary" size="lg" fullWidth loading={ctrl.submitting}>
              Create Account &amp; Enter Portal
            </Button>
          </form>
        </div>
      </div>
    </PublicShell>
  );
}
