/**
 * @file Stateful hooks for fetching listing details and executing queue/OTP/report mutations.
 * @description Extracted cleanly from ItemDetailScreen to obey module length and complexity thresholds.
 * @module @necxchange/frontend/ui/screens/item/useItemController
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateUuid } from '../../../lib/clock.js';
import { usePolitePolling } from '../../../lib/usePolitePolling.js';
import * as services from '../../../services';
import { useApp } from '../../../state/AppContext.jsx';

function applyFetchState(res, setLoading, setError, setData) {
  setLoading(false);
  if (!res.ok) {
    setError(res.error);
    return res;
  }
  setError('');
  setData(res.data);
  return res;
}

function buildRunAction({ user, reloadNow, setActionBusy, setFeedback, refreshNotifications }) {
  return async (fn, successMsg = '') => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await fn();
    setActionBusy(false);
    reloadNow();
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return res;
    }
    if (successMsg) {
      setFeedback({ type: 'success', message: successMsg });
    }
    await refreshNotifications(user.id);
    return res;
  };
}

/**
 * Custom hook handling item fetching, loading/error states, and action execution.
 * @param {string} id - Listing identifier from route params.
 * @param {object | null} user - Signed-in student record.
 * @returns {object} Async item data, UI feedback state, and execution helper.
 */
export function useItemFetchState(id, user) {
  const { refreshNotifications, refreshSession, serviceStatus } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const reloadNow = useCallback(
    (signal) => {
      if (!user) {
        return undefined;
      }
      let cancelled = false;
      services.getListingById(user.id, id, { signal }).then((res) => {
        if (!cancelled && !signal?.aborted) {
          applyFetchState(res, setLoading, setError, setData);
        }
      });
      return () => {
        cancelled = true;
      };
    },
    [user, id]
  );

  useEffect(() => reloadNow(), [reloadNow]);
  usePolitePolling(
    (signal) =>
      user
        ? services.getListingById(user.id, id, { signal }).then((res) => {
            if (res.ok && !signal.aborted) {
              setData(res.data);
            }
            return res;
          })
        : Promise.resolve({ ok: true }),
    Boolean(user && serviceStatus?.hasBackend)
  );

  const runAction = buildRunAction({
    user,
    reloadNow,
    setActionBusy,
    setFeedback,
    refreshNotifications,
  });

  return {
    data,
    loading,
    error,
    actionBusy,
    feedback,
    setFeedback,
    reloadNow,
    runAction,
    refreshSession,
    navigate,
  };
}

function useReportAction({ user, core, setReportOpen, setReportBusy, setReportError }) {
  return async (payload) => {
    setReportBusy(true);
    setReportError('');
    const res = await services.submitReport(user.id, payload);
    setReportBusy(false);
    if (!res.ok) {
      return setReportError(res.error);
    }
    setReportOpen(false);
    core.setFeedback({
      type: 'success',
      message: `Report submitted (${res.data.report.urgency} urgency).`,
    });
    return core.reloadNow();
  };
}

function useOtpAndInspectActions({ id, user, core, otpInput, setOtpInput }) {
  const handleInspect = async (checks) => {
    const res = await core.runAction(() =>
      services.submitInspection(user.id, { listingId: id, checks })
    );
    if (res.ok) {
      const msg = res.data.bothConfirmed
        ? 'Both Seller and Buyer inspections confirmed! 4-digit OTP entry is now unlocked.'
        : 'Your inspection checklist was saved. Waiting for counterparty confirmation.';
      core.setFeedback({ type: 'success', message: msg });
    }
  };
  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    const res = await core.runAction(() =>
      services.verifyOtp(user.id, { listingId: id, otp: otpInput })
    );
    if (!res.ok) {
      return;
    }
    if (res.data.outcome === 'completed') {
      core.setFeedback({
        type: 'success',
        message: 'Handover verified! Item marked complete and recorded.',
      });
    } else if (res.data.outcome === 'blocked_and_reassigned') {
      core.setFeedback({
        type: 'warning',
        message:
          '3 wrong OTP attempts recorded. Buyer received a 7-day block + Admin flag; #2 promoted.',
      });
      await core.refreshSession({ silent: true });
    }
    setOtpInput('');
  };
  return { handleInspect, handleVerifyOtp };
}

/**
 * Custom hook managing OTP verification, report dialog, and buyer/seller actions.
 * @param {string} id - Target listing identifier.
 * @param {object | null} user - Signed-in user object.
 * @param {object} core - Fetch/action state returned from useItemFetchState.
 * @returns {object} Event handlers and input states.
 */
export function useItemActions(id, user, core) {
  const [verificationId, setVerificationId] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');
  const reqIdemKeyRef = useRef(generateUuid());

  const handleRequestItem = async (event) => {
    event.preventDefault();
    try {
      const res = await core.runAction(
        () =>
          services.requestItem(user.id, {
            listingId: id,
            verificationId,
            idempotencyKey: reqIdemKeyRef.current,
          }),
        'Added to FIFO queue. You will be notified when the seller responds.'
      );
      if (res.ok) {
        setVerificationId('');
      }
    } finally {
      reqIdemKeyRef.current = generateUuid();
    }
  };

  const otpHandlers = useOtpAndInspectActions({ id, user, core, otpInput, setOtpInput });
  const handleReportSubmit = useReportAction({
    user,
    core,
    setReportOpen,
    setReportBusy,
    setReportError,
  });
  return {
    verificationId,
    setVerificationId,
    otpInput,
    setOtpInput,
    reportOpen,
    setReportOpen,
    reportBusy,
    reportError,
    setReportError,
    handleRequestItem,
    ...otpHandlers,
    handleReportSubmit,
  };
}
