/**
 * @file Item Detail Screen managing buyer queue participation, seller OTP handover, and urgent Help reporting.
 * @description Coordinates modular ItemShowcaseCard, ItemBuyerPanel, ItemSellerPanel, and useItemController.
 * @module @necxchange/frontend/ui/screens/ItemDetailScreen
 */

import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, ShieldAlert } from 'lucide-react';
import { useAutoRetryOnOnline } from '../../lib/useAutoRetryOnOnline.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import { ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { OtpBanner } from '../components/OtpBanner.jsx';
import { ReportModal } from '../components/ReportModal.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { BuyerRequestCard, FifoQueueCard } from './item/ItemBuyerPanel.jsx';
import { SellerHandoverCard } from './item/ItemSellerPanel.jsx';
import { ItemShowcaseCard } from './item/ItemShowcaseCard.jsx';
import { useItemActions, useItemFetchState } from './item/useItemController.js';

function isBuyerInspectionDone(inspection) {
  const buyer = inspection?.buyer;
  return Boolean(
    buyer && buyer.confirmedAt && buyer.matchesPhoto && buyer.working && buyer.noDamage
  );
}

function ItemTopBar(props) {
  const {
    isLockedParticipant,
    reportableTarget,
    alreadyReported,
    actionBusy,
    onNeedHelp,
    onOpenReport,
  } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link
        to="/browse"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        Back to Marketplace
      </Link>
      <div className="flex items-center gap-2">
        {isLockedParticipant && (
          <Button variant="danger" size="sm" loading={actionBusy} onClick={onNeedHelp}>
            <LifeBuoy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Need help
          </Button>
        )}
        {reportableTarget && !alreadyReported && (
          <Button variant="danger-outline" size="sm" onClick={onOpenReport}>
            <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Report Issue
          </Button>
        )}
        {alreadyReported && (
          <span className="text-xs font-semibold text-ink-soft">Report logged</span>
        )}
      </div>
    </div>
  );
}

function ItemRoleActionColumn(props) {
  const { id, isSeller, isLockedBuyer, listing, queue, user, core, actions } = props;
  if (!isSeller) {
    return (
      <BuyerRequestCard
        listing={listing}
        user={user}
        myActiveRequest={core.data.myActiveRequest}
        isLockedBuyer={isLockedBuyer}
        hasPrivateAccess={Boolean(listing.meetUpSpot)}
        verificationId={actions.verificationId}
        actionBusy={core.actionBusy}
        onVerificationChange={actions.setVerificationId}
        onRequestItem={actions.handleRequestItem}
        onSubmitInspection={actions.handleInspect}
        onCancelRequest={(requestId) =>
          core.runAction(
            () => services.cancelRequest(user.id, { listingId: id, requestId }),
            'Request cancelled.'
          )
        }
      />
    );
  }
  const lockedReq = queue.find((row) => row.status === 'locked') || queue[0];
  return (
    <SellerHandoverCard
      listing={listing}
      firstPending={queue.find((row) => row.status === 'pending')}
      lockedEntry={queue.find((row) => row.status === 'locked')}
      nextUpAfterLocked={queue.find((row) => row.status === 'pending')}
      buyerInspected={isBuyerInspectionDone(listing.inspection)}
      otpInput={actions.otpInput}
      actionBusy={core.actionBusy}
      onOtpChange={actions.setOtpInput}
      onAcceptFirst={(requestId) =>
        core.runAction(
          () => services.acceptRequest(user.id, { listingId: id, requestId }),
          'Item locked to #1.'
        )
      }
      onNoShow={async () => {
        await core.runAction(
          () => services.rejectNoShow(user.id, { listingId: id, requestId: lockedReq?.id }),
          'Queue updated.'
        );
        actions.setOtpInput('');
      }}
      onSendOtp={() =>
        core.runAction(() => services.sendOtp(user.id, { listingId: id }), '4-digit OTP sent.')
      }
      onVerifyOtp={actions.handleVerifyOtp}
    />
  );
}

function ItemDetailBody(props) {
  const { id, user, core, actions } = props;
  if (core.loading) {
    return <LoadingState message="Loading listing and queue details..." />;
  }
  if (core.error) {
    return <ErrorState message={core.error} onRetry={core.reloadNow} />;
  }
  const listing = core.data.listing;
  const queue = core.data.queue || [];
  const safeUid = user ? user.id : '';
  const isLockedBuyer = listing.lockedBuyerId === safeUid;
  const showBuyerOtp =
    isLockedBuyer && listing.status === 'Fixed/Locked' && Boolean(listing.otpCode);

  return (
    <div className="space-y-5">
      <ToastBanner
        type={core.feedback.type}
        message={core.feedback.message}
        onDismiss={() => core.setFeedback({ type: '', message: '' })}
      />
      {showBuyerOtp && <OtpBanner listing={listing} />}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <ItemShowcaseCard listing={listing} />
        <div className="space-y-4 lg:col-span-5">
          <ItemRoleActionColumn
            id={id}
            isSeller={listing.sellerId === safeUid}
            isLockedBuyer={isLockedBuyer}
            listing={listing}
            queue={queue}
            user={user}
            core={core}
            actions={actions}
          />
          <FifoQueueCard queue={queue} />
        </div>
      </div>
    </div>
  );
}

/**
 * Item Detail Screen rendering showcase card, buyer/seller handover controls, queue, and report modal.
 *
 * @returns {JSX.Element} Complete listing detail view.
 */
export function ItemDetailScreen() {
  const { id } = useParams();
  const { user, serviceStatus } = useApp();
  const core = useItemFetchState(id, user);
  const actions = useItemActions(id, user, core);
  useAutoRetryOnOnline({
    error: core.error,
    connectionState: serviceStatus?.connectionState,
    onRetry: core.reloadNow,
  });

  const safeData = core.data || {};
  const listing = safeData.listing;
  const safeUserId = user ? user.id : '';
  const isLockedParticipant =
    Boolean(listing && listing.status === 'Fixed/Locked') &&
    (listing.sellerId === safeUserId || listing.lockedBuyerId === safeUserId);

  const handleNeedHelp = async () => {
    const res = await core.runAction(() =>
      services.requestHelpOnLockedMeetup(safeUserId, { listingId: id })
    );
    if (res.ok) {
      core.navigate(`/admin/cases/${res.data.report.id}`);
    }
  };

  return (
    <AppShell>
      <ItemTopBar
        isLockedParticipant={isLockedParticipant}
        reportableTarget={safeData.reportableTarget}
        alreadyReported={safeData.alreadyReported}
        actionBusy={core.actionBusy}
        onNeedHelp={handleNeedHelp}
        onOpenReport={() => actions.setReportOpen(true)}
      />
      <ItemDetailBody id={id} user={user} core={core} actions={actions} />
      <ReportModal
        open={actions.reportOpen}
        targetUser={safeData.reportableTarget}
        listing={listing}
        loading={actions.reportBusy}
        error={actions.reportError}
        onSubmit={actions.handleReportSubmit}
        onClose={() => {
          actions.setReportOpen(false);
          actions.setReportError('');
        }}
      />
    </AppShell>
  );
}
