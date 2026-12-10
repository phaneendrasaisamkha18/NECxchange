/**
 * @file Student authentication view with credential sign-in and conditional local sample switcher.
 * @description Renders clean 2-column layout in live production mode and reveals quick-switchers only when server allows demoData.
 * @module @necxchange/frontend/ui/screens/LoginScreen
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, LogIn, ShieldCheck } from 'lucide-react';
import { nowMs } from '../../lib/clock.js';
import { REG_ID_REQUIRED_LENGTH } from '../../lib/constants.js';
import { normalizeRegId } from '../../lib/format.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { Button } from '../components/Button.jsx';
import { TextInput } from '../components/FormField.jsx';
import { PublicShell } from '../components/PublicShell.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { CampusRulesPanel } from './auth/CampusRulesPanel.jsx';
import { DemoQuickSwitcher } from './auth/DemoQuickSwitcher.jsx';

function LoginCardHeading() {
  return (
    <div className="flex items-center gap-3 border-b border-border pb-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas text-accent-text">
        <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div>
        <h1 className="font-display text-2xl font-bold leading-tight text-ink">Student Sign In</h1>
        <p className="mt-0.5 text-sm text-ink-soft">
          Enter your {REG_ID_REQUIRED_LENGTH}-character NEC Registration ID and passkey.
        </p>
      </div>
    </div>
  );
}

function LoginFormCard(props) {
  const { regId, passkey, fieldErrors, serverError, infoMsg, submitting } = props;

  return (
    <section className="space-y-5 rounded-lg border border-border bg-card p-6 shadow-card">
      <LoginCardHeading />
      <ToastBanner type="error" message={serverError} onDismiss={props.onClearError} />
      <ToastBanner type="success" message={infoMsg} onDismiss={props.onClearInfo} />

      <form onSubmit={props.onSubmit} className="space-y-4" noValidate>
        <TextInput
          id="login-regid"
          label={`Registration ID (${REG_ID_REQUIRED_LENGTH} characters)`}
          required
          maxLength={REG_ID_REQUIRED_LENGTH}
          placeholder="e.g. 22NEC0000501"
          className="tracking-wide"
          value={regId}
          onChange={(event) => props.onRegIdChange(normalizeRegId(event.target.value))}
          helper={`${REG_ID_REQUIRED_LENGTH} characters only (${regId.length}/${REG_ID_REQUIRED_LENGTH})`}
          error={fieldErrors.regId}
          autoComplete="username"
        />
        <TextInput
          id="login-passkey"
          label="Passkey"
          type="password"
          required
          placeholder="Minimum 6 characters"
          value={passkey}
          onChange={(event) => props.onPasskeyChange(event.target.value)}
          error={fieldErrors.passkey}
          autoComplete="current-password"
        />
        <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
          <span>Sign In to Campus Portal</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm">
        <Link
          to="/forgot-passkey"
          className="min-h-[44px] py-2 font-semibold text-accent-text hover:underline"
        >
          Forgot Passkey?
        </Link>
        <Link
          to="/signup"
          className="min-h-[44px] py-2 font-semibold text-accent-text hover:underline"
        >
          New student? Create account
        </Link>
      </div>
    </section>
  );
}

function validateLoginInputs(regId, passkey) {
  const errs = {};
  if (!regId.trim()) {
    errs.regId = 'Registration ID is required.';
  }
  if (!passkey) {
    errs.passkey = 'Passkey is required.';
  }
  return errs;
}

function useResetQueryParamEffect(searchParams, resetDemoData, navigate, setInfoMsg) {
  useEffect(() => {
    if (searchParams.get('reset') !== '1') {
      return;
    }
    resetDemoData({ clearSessions: true }).then((res) => {
      if (res.ok) {
        setInfoMsg('Local sample dataset restored cleanly.');
        navigate('/login', { replace: true });
      }
    });
  }, [searchParams, resetDemoData, navigate, setInfoMsg]);
}

function useLoginController() {
  const { login, demoUsers, publicConfig, quickSwitchUser, resetDemoData } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [regId, setRegId] = useState('');
  const [passkey, setPasskey] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useResetQueryParamEffect(searchParams, resetDemoData, navigate, setInfoMsg);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errs = validateLoginInputs(regId, passkey);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      return undefined;
    }
    setSubmitting(true);
    setServerError('');
    const res = await login({ regId, passkey });
    setSubmitting(false);
    return res.ok ? navigate('/hub') : setServerError(res.error);
  };

  const handleQuickSwitch = async (userId) => {
    setServerError('');
    setInfoMsg('');
    const res = await quickSwitchUser(userId);
    return res.ok ? navigate('/hub') : setServerError(res.error);
  };

  const handleResetDemo = async () => {
    setServerError('');
    const res = await resetDemoData();
    if (res.ok) {
      setInfoMsg('Sample NEC users, listings, queues, OTPs, and reports restored.');
    } else {
      setServerError(res.error || 'Admin token required to reset demo data.');
    }
  };

  return {
    demoUsers,
    publicConfig,
    regId,
    setRegId,
    passkey,
    setPasskey,
    fieldErrors,
    serverError,
    setServerError,
    infoMsg,
    setInfoMsg,
    submitting,
    handleSubmit,
    handleQuickSwitch,
    handleResetDemo,
  };
}

/**
 * Student Login Screen orchestrator component.
 *
 * @returns {JSX.Element} Full login workspace inside PublicShell.
 */
export function LoginScreen() {
  const ctrl = useLoginController();
  const [genderTab, setGenderTab] = useState('All');
  const [renderNow] = useState(() => nowMs());

  useEffect(() => {
    services.triggerSilentBackendWakeup();
  }, []);

  const showSampleSwitcher = Boolean(ctrl.publicConfig?.demoData && ctrl.demoUsers.length > 0);
  const adminHeaderLink = (
    <Link
      to="/admin"
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-soft hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
    >
      <ShieldCheck className="h-4 w-4 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
      <span>Faculty Admin Portal</span>
    </Link>
  );

  return (
    <PublicShell title="Student Sign In" maxWidth="max-w-5xl" headerRight={adminHeaderLink}>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className={showSampleSwitcher ? 'flex flex-col gap-4 lg:col-span-5' : 'lg:col-span-7'}>
          <LoginFormCard
            regId={ctrl.regId}
            passkey={ctrl.passkey}
            fieldErrors={ctrl.fieldErrors}
            serverError={ctrl.serverError}
            infoMsg={ctrl.infoMsg}
            submitting={ctrl.submitting}
            onRegIdChange={ctrl.setRegId}
            onPasskeyChange={ctrl.setPasskey}
            onSubmit={ctrl.handleSubmit}
            onClearError={() => ctrl.setServerError('')}
            onClearInfo={() => ctrl.setInfoMsg('')}
          />
          {showSampleSwitcher && <CampusRulesPanel />}
        </div>
        {showSampleSwitcher ? (
          <DemoQuickSwitcher
            demoUsers={ctrl.demoUsers}
            genderTab={genderTab}
            renderNow={renderNow}
            onTabChange={setGenderTab}
            onQuickSwitch={ctrl.handleQuickSwitch}
            onResetDemo={ctrl.handleResetDemo}
          />
        ) : (
          <div className="lg:col-span-5">
            <CampusRulesPanel />
          </div>
        )}
      </div>
    </PublicShell>
  );
}
