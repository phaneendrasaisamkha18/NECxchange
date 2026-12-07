/**
 * @file Unrestricted senior Sell/Donate gear publishing screen with automatic category tagging.
 * @description Enforces 1st-year restriction, photo compression, Hall Ticket verification, and publishes cleanly.
 * @module @necxchange/frontend/ui/screens/SellScreen
 */

import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { MEETUP_SPOTS, MEETUP_TIMES, USAGE_OPTIONS } from '../../lib/constants.js';
import { inferCategoryTag } from '../../lib/format.js';
import { compressImageFile, getSampleGearPhoto } from '../../lib/image.js';
import { validateListingForm } from '../../lib/validation.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { Button } from '../components/Button.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { SellModeDetailsSection, SellPhotoSection } from './sell/SellDetailsAndPhotoSections.jsx';
import { SellPreviewAside } from './sell/SellPreviewAside.jsx';
import { SellMeetupVerificationSection } from './sell/SellVerificationSection.jsx';

function buildSellerDefaults(userObj) {
  return {
    sellerName: userObj.fullName || '',
    sellerRegId: userObj.regId || '',
    hallTicketNo: userObj.hallTicketNo || '',
    sellerPhone: userObj.phone || '',
    sellerBlock: userObj.block || 'A-Block',
    sellerClassNo: userObj.classNo || '',
    sellerSection: userObj.section || '',
  };
}

/**
 * Builds initial form state pre-filled cleanly from signed-in senior profile details.
 * @param {object | null} rawUser - Signed-in student record.
 * @returns {object} Initial SellScreen form state object.
 */
function createInitialSellForm(rawUser) {
  return {
    mode: 'Sell',
    itemName: '',
    usage: USAGE_OPTIONS[1],
    price: '',
    originalPrice: '',
    description: '',
    photoDataUrl: getSampleGearPhoto('drafter'),
    meetUpSpot: MEETUP_SPOTS[0],
    meetUpTime: MEETUP_TIMES[0],
    ...buildSellerDefaults(rawUser || {}),
  };
}

/**
 * Deletes a single error key immutably from a validation error map.
 * @param {object} errors - Existing validation error map.
 * @param {string} key - Field key to clear.
 * @returns {object} New error dictionary without bracket assignment.
 */
function omitErrorKey(errors, key) {
  const errMap = new Map(Object.entries(errors));
  errMap.delete(key);
  return Object.fromEntries(errMap.entries());
}

/**
 * Publishes listing to services and redirects cleanly on success.
 * @param {object} params - Submission dependencies and form payload.
 * @returns {Promise<void>} Resolves once submission state finishes.
 */
async function publishListing(params) {
  const {
    user,
    form,
    inferredCategory,
    setSubmitting,
    setServerError,
    setErrors,
    focusErrors,
    refreshSession,
    navigate,
  } = params;
  setSubmitting(true);
  setServerError('');
  const res = await services.createListing(user.id, { ...form, category: inferredCategory });
  setSubmitting(false);
  if (!res.ok) {
    setErrors(res.data?.errors || {});
    setServerError(res.error);
    return focusErrors();
  }
  await refreshSession({ silent: true });
  return navigate(`/item/${res.data.listing.id}`);
}

function useSellPhotoUpload(updateField) {
  const [photoInfo, setPhotoInfo] = useState('Sample gear image ready');
  const [photoError, setPhotoError] = useState('');
  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return undefined;
    }
    setPhotoError('');
    const result = await compressImageFile(file);
    if (!result.ok) {
      return setPhotoError(result.error);
    }
    updateField('photoDataUrl', result.dataUrl);
    return setPhotoInfo(`Compressed "${file.name}" (${result.sizeKb} KB)`);
  };
  return { photoInfo, setPhotoInfo, photoError, setPhotoError, handleFileUpload };
}

/**
 * Encapsulates Sell form state, photo compression, auto-category tag, and publishing action.
 * @param {object} errorBoxRef - Ref for focusing validation errors cleanly.
 * @returns {object} Stateful sell controller object.
 */
function useSellController(errorBoxRef) {
  const { user, refreshSession } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => createInitialSellForm(user));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inferredCategory = useMemo(
    () => inferCategoryTag(form.itemName, form.description),
    [form.itemName, form.description]
  );
  const focusErrors = () => window.setTimeout(() => errorBoxRef.current?.focus(), 0);
  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => omitErrorKey(prev, key));
  };
  const photoCtrl = useSellPhotoUpload(updateField);
  const handleModeSwitch = (mode) => {
    setForm((prev) => ({ ...prev, mode, price: mode === 'Donate' ? '0' : prev.price }));
    setErrors((prev) => omitErrorKey(prev, 'price'));
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateListingForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setServerError('Please review highlighted fields below.');
      return focusErrors();
    }
    return publishListing({
      user,
      form,
      inferredCategory,
      setSubmitting,
      setServerError,
      setErrors,
      focusErrors,
      refreshSession,
      navigate,
    });
  };
  return {
    user,
    form,
    inferredCategory,
    ...photoCtrl,
    errors,
    serverError,
    setServerError,
    submitting,
    updateField,
    handleModeSwitch,
    handleSubmit,
  };
}

/**
 * Renders the 2nd–4th year senior Sell/Donate grid layout cleanly.
 * @param {object} props - Sell controller state and cancel callback.
 * @returns {JSX.Element} Two-column form and live preview container.
 */
function SellFormGrid(props) {
  const { ctrl, onCancel } = props;
  return (
    <form
      onSubmit={ctrl.handleSubmit}
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
      noValidate
    >
      <div className="space-y-5 lg:col-span-8">
        <SellModeDetailsSection
          form={ctrl.form}
          inferredCategory={ctrl.inferredCategory}
          errors={ctrl.errors}
          onUpdate={ctrl.updateField}
          onModeSwitch={ctrl.handleModeSwitch}
        />
        <SellPhotoSection
          photoDataUrl={ctrl.form.photoDataUrl}
          photoInfo={ctrl.photoInfo}
          photoError={ctrl.photoError}
          onFileChange={ctrl.handleFileUpload}
          onPickSample={(opt, url) => {
            ctrl.updateField('photoDataUrl', url);
            ctrl.setPhotoInfo(`Sample ${opt.label} selected`);
            ctrl.setPhotoError('');
          }}
        />
        <SellMeetupVerificationSection
          form={ctrl.form}
          userRegId={ctrl.user?.regId || ''}
          isHallTicketLocked={Boolean(ctrl.user?.hallTicketLocked)}
          errors={ctrl.errors}
          onUpdate={ctrl.updateField}
        />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="lg" loading={ctrl.submitting}>
            Publish Listing
          </Button>
        </div>
      </div>

      <SellPreviewAside
        form={ctrl.form}
        inferredCategory={ctrl.inferredCategory}
        user={ctrl.user}
        isHallTicketLocked={Boolean(ctrl.user?.hallTicketLocked)}
      />
    </form>
  );
}

/**
 * Senior Sell & Donate Screen allowing unrestricted gear entry with live category tagging.
 * @returns {JSX.Element} Sell/Donate screen inside AppShell.
 */
export function SellScreen() {
  const navigate = useNavigate();
  const errorBoxRef = useRef(null);
  const ctrl = useSellController(errorBoxRef);

  if (ctrl.user?.year === '1st') {
    return (
      <AppShell
        title="Sell or Donate Academic Gear"
        subtitle="Policy Notice: Month-1 First-Year Buyer Protection"
      >
        <EmptyState
          icon={ShieldAlert}
          title="1st-Year Students Can Request & Buy Only"
          description="To protect incoming 1st-year students, only 2nd, 3rd, and 4th-year seniors verified with Reg'd ID + Hall Ticket can post gear."
          actionLabel="Back to Browse Gear"
          onAction={() => navigate('/browse')}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Sell or Donate Academic Gear"
      subtitle={`Listing inside ${ctrl.user?.gender} Portal · Verified by Reg'd ID + Hall Ticket`}
    >
      <div ref={errorBoxRef} tabIndex={-1} className="focus:outline-none">
        <ToastBanner
          type="error"
          message={ctrl.serverError}
          onDismiss={() => ctrl.setServerError('')}
        />
      </div>
      <SellFormGrid ctrl={ctrl} onCancel={() => navigate('/browse')} />
    </AppShell>
  );
}
