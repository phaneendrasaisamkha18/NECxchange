import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Lock, AlertCircle, CheckCircle2, MapPin, BadgeCheck, Eye } from 'lucide-react';
import {
  BLOCKS,
  CATEGORIES,
  MEETUP_SPOTS,
  MEETUP_TIMES,
  USAGE_OPTIONS,
} from '../../lib/constants';
import {
  formatCurrency,
  getCategoryLabel,
  normalizeHallTicket,
  normalizePhone,
  normalizeRegId,
} from '../../lib/format';
import {
  compressImageFile,
  estimateDataUrlBytes,
  getSampleGearPhoto,
  SAMPLE_PHOTO_OPTIONS,
} from '../../lib/image';
import { validateListingForm } from '../../lib/validation';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { AppShell } from '../components/AppShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { SelectInput, TextAreaInput, TextInput } from '../components/FormField';
import { ToastBanner } from '../components/ToastBanner';

function StepHeading({ number, title, subtitle, color = 'bg-[#163052]' }) {
  return (
    <div className="flex items-start gap-3 pb-3 border-b border-[#DCD9D0]">
      <span
        className={`w-6 h-6 rounded ${color} text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums`}
      >
        {number}
      </span>
      <div>
        <h2 className="font-serif text-base font-semibold text-[#18181B]">{title}</h2>
        {subtitle && <p className="text-xs text-[#475569]">{subtitle}</p>}
      </div>
    </div>
  );
}

export function SellScreen() {
  const { user, updateCurrentUser } = useApp();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    itemName: '',
    category: 'drafter',
    description: '',
    originalPrice: '',
    price: '',
    mode: 'Sell',
    usage: '1 Year',
    photoDataUrl: getSampleGearPhoto('drafter'),
    sellerRegId: user?.regId || '',
    hallTicketNo: user?.hallTicketNo || '',
    sellerName: user?.fullName || '',
    sellerBlock: user?.block || BLOCKS[0],
    sellerClassNo: user?.classNo || '',
    sellerSection: user?.section || '',
    sellerPhone: user?.phone || '',
    meetUpSpot: MEETUP_SPOTS[0],
    meetUpTime: MEETUP_TIMES[1],
  });

  const [photoInfo, setPhotoInfo] = useState('Sample gear illustration selected');
  const [photoError, setPhotoError] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user?.year === '1st') {
    return (
      <AppShell
        title="Sell or Donate Gear"
        subtitle="Listing is restricted to 2nd, 3rd, and 4th year students."
      >
        <EmptyState
          icon={AlertCircle}
          title="1st-Year Students Can Browse & Request Only"
          description="Only 2nd, 3rd, and 4th year seniors can post items for sale or donation. You can browse all 7 branches or check the Donation Box."
          actionLabel="Browse Available Gear"
          onAction={() => navigate('/browse')}
        />
      </AppShell>
    );
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleModeChange = (nextMode) => {
    setForm((prev) => ({
      ...prev,
      mode: nextMode,
      price: nextMode === 'Donate' ? '0' : prev.price === '0' ? '' : prev.price,
    }));
    setErrors((prev) => ({ ...prev, price: '' }));
  };

  const handleCategoryChange = (nextCategory) => {
    setForm((prev) => ({
      ...prev,
      category: nextCategory,
      photoDataUrl: prev.photoDataUrl.startsWith('data:image/svg+xml')
        ? getSampleGearPhoto(nextCategory)
        : prev.photoDataUrl,
    }));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const { dataUrl, bytes } = await compressImageFile(file);
      updateField('photoDataUrl', dataUrl);
      setPhotoInfo(`Compressed uploaded photo (${Math.round(bytes / 1024)} KB)`);
    } catch (err) {
      setPhotoError(err.message || 'Could not process image.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateListingForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setServerError('');
    const res = await services.createListing(user.id, form);
    setSubmitting(false);

    if (!res.ok) {
      if (res.data?.errors) setErrors(res.data.errors);
      setServerError(res.error);
      return;
    }

    if (res.data.user) {
      updateCurrentUser(res.data.user);
    }
    navigate(`/item/${res.data.listing.id}`);
  };

  const isHallTicketLocked = Boolean(user?.hallTicketLocked && user?.hallTicketNo);
  const isDonate = form.mode === 'Donate';
  const numericPrice = isDonate ? 0 : Number(form.price || 0);
  const numericOriginal = Number(form.originalPrice || 0);
  const previewSavings = !isDonate && numericOriginal > numericPrice ? numericOriginal - numericPrice : 0;

  return (
    <AppShell
      title="List Campus Gear"
      subtitle={`Branch (${user?.branch}) and Portal (${user?.gender}) are linked automatically to your account.`}
    >
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start" noValidate>
        <div className="lg:col-span-8 space-y-5">
          {serverError && (
            <ToastBanner type="error" message={serverError} onDismiss={() => setServerError('')} />
          )}

          <div className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-4">
            <StepHeading
              number="01"
              title="Listing Mode & Item Details"
              subtitle="Choose Sell (₹) or Donate (₹0 Donation Box automatically)."
              color="bg-[#163052]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleModeChange('Sell')}
                className={`p-3.5 rounded-lg border text-left transition-colors duration-150 ${
                  form.mode === 'Sell'
                    ? 'border-[#163052] bg-[#EDF2F7] text-[#163052]'
                    : 'border-[#DCD9D0] bg-white text-[#475569] hover:bg-[#F2F0EA]'
                }`}
              >
                <div className="text-sm font-bold">Sell (₹)</div>
                <div className="text-xs mt-0.5">Set a fair student-to-student price</div>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('Donate')}
                className={`p-3.5 rounded-lg border text-left transition-colors duration-150 ${
                  form.mode === 'Donate'
                    ? 'border-[#15803D] bg-[#ECFDF5] text-[#15803D]'
                    : 'border-[#DCD9D0] bg-white text-[#475569] hover:bg-[#F2F0EA]'
                }`}
              >
                <div className="text-sm font-bold">Donate (₹0)</div>
                <div className="text-xs mt-0.5">Price set to ₹0; routed to Donation Box</div>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                id="sell-item-name"
                label="Item Title"
                required
                placeholder="e.g. Omega Mini Drafter"
                value={form.itemName}
                onChange={(e) => updateField('itemName', e.target.value)}
                error={errors.itemName}
              />
              <SelectInput
                id="sell-category"
                label="Category"
                required
                value={form.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                options={CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
                error={errors.category}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-[#18181B]">Branch</label>
                <div className="rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] px-3.5 py-2 font-mono text-sm font-semibold text-[#163052]">
                  {user?.branch}
                </div>
              </div>
              <SelectInput
                id="sell-usage"
                label="Usage Duration"
                required
                value={form.usage}
                onChange={(e) => updateField('usage', e.target.value)}
                options={USAGE_OPTIONS}
                error={errors.usage}
              />
              <TextInput
                id="sell-price"
                label="Price (Rs.)"
                required={form.mode === 'Sell'}
                type="number"
                min="0"
                disabled={form.mode === 'Donate'}
                value={form.mode === 'Donate' ? '0' : form.price}
                onChange={(e) => updateField('price', e.target.value)}
                helper={form.mode === 'Donate' ? 'Auto-set to 0' : undefined}
                error={errors.price}
              />
              <TextInput
                id="sell-original-price"
                label="Original Price (Rs.)"
                type="number"
                min="0"
                placeholder="e.g. 650"
                value={form.originalPrice}
                onChange={(e) => updateField('originalPrice', e.target.value)}
                helper="Optional savings ref"
                error={errors.originalPrice}
              />
            </div>

            <TextAreaInput
              id="sell-description"
              label="Condition & Description (Optional)"
              placeholder="Mention condition, brand, or included accessories."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
            />
          </div>

        <div className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-4">
          <StepHeading
            number="02"
            title="Gear Photo (Max 300 KB)"
            subtitle="Upload a photo (auto-compressed) or pick a sample category image."
            color="bg-[#163052]"
          />

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-4 aspect-[16/10] rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] overflow-hidden">
                <img
                  src={form.photoDataUrl}
                  alt="Selected gear preview"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="sm:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C7D3E3] bg-[#EDF2F7] text-xs font-semibold text-[#163052] hover:bg-[#DFE7F1] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Upload &amp; Compress Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                  <span className="font-mono text-[11px] text-[#475569] tabular-nums">
                    {photoInfo} ({Math.max(1, Math.round(estimateDataUrlBytes(form.photoDataUrl) / 1024))} KB)
                  </span>
                </div>

                {photoError && <p className="text-xs font-medium text-[#B91C1C]">{photoError}</p>}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#475569]">Or pick a sample photo:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_PHOTO_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          updateField('photoDataUrl', getSampleGearPhoto(opt.id));
                          setPhotoInfo(`Sample ${opt.label} selected`);
                          setPhotoError('');
                        }}
                        className="px-2.5 py-1 rounded border border-[#DCD9D0] bg-white text-xs font-medium text-[#18181B] hover:bg-[#F2F0EA] hover:border-[#163052]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-4">
            <StepHeading
              number="03"
              title="Campus Meet-up & Senior Verification"
              subtitle="Phone, classroom, and meet-up spot stay private until you lock buyer #1."
              color="bg-[#163052]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectInput
                id="sell-spot"
                label="Campus Meet-up Spot"
                required
                value={form.meetUpSpot}
                onChange={(e) => updateField('meetUpSpot', e.target.value)}
                options={MEETUP_SPOTS}
                helper="Revealed only to locked buyer"
                error={errors.meetUpSpot}
              />
              <TextInput
                id="sell-time"
                label="Preferred Time Window"
                required
                list="meetup-time-presets"
                value={form.meetUpTime}
                onChange={(e) => updateField('meetUpTime', e.target.value)}
                helper="e.g. 12:45 PM - 01:15 PM"
                error={errors.meetUpTime}
              />
              <datalist id="meetup-time-presets">
                {MEETUP_TIMES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                id="sell-regid"
                label="Verify Your Registration ID (12 chars)"
                required
                maxLength={12}
                className="font-mono tracking-wide"
                value={form.sellerRegId}
                onChange={(e) => updateField('sellerRegId', normalizeRegId(e.target.value))}
                helper={`Must match your account (${user?.regId})`}
                error={errors.sellerRegId}
              />

              <TextInput
                id="sell-hallticket"
                label="Hall Ticket No."
                required
                disabled={isHallTicketLocked}
                className="font-mono tracking-wide"
                value={form.hallTicketNo}
                onChange={(e) => updateField('hallTicketNo', normalizeHallTicket(e.target.value))}
                helper={
                  isHallTicketLocked
                    ? 'Hall Ticket is verified and locked to your account.'
                    : 'Required on first listing; once saved, it locks permanently.'
                }
                error={errors.hallTicketNo}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                id="sell-name"
                label="Your Name"
                required
                value={form.sellerName}
                onChange={(e) => updateField('sellerName', e.target.value)}
                error={errors.sellerName}
              />
              <TextInput
                id="sell-phone"
                label="Contact Phone (Locked buyer only)"
                required
                inputMode="numeric"
                className="font-mono"
                value={form.sellerPhone}
                onChange={(e) => updateField('sellerPhone', normalizePhone(e.target.value))}
                error={errors.sellerPhone}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectInput
                id="sell-block"
                label="Block"
                required
                value={form.sellerBlock}
                onChange={(e) => updateField('sellerBlock', e.target.value)}
                options={BLOCKS}
                error={errors.sellerBlock}
              />
              <TextInput
                id="sell-classno"
                label="Class No."
                required
                value={form.sellerClassNo}
                onChange={(e) => updateField('sellerClassNo', e.target.value)}
                error={errors.sellerClassNo}
              />
              <TextInput
                id="sell-section"
                label="Section"
                required
                value={form.sellerSection}
                onChange={(e) => updateField('sellerSection', e.target.value.toUpperCase())}
                error={errors.sellerSection}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button variant="secondary" onClick={() => navigate('/hub')} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="lg" loading={submitting}>
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              {form.mode === 'Donate' ? 'Post to Donation Box' : 'Publish Listing'}
            </Button>
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="card-surface overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F2F0EA] border-b border-[#E4E1D8] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                <Eye className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                Live Card Preview
              </span>
              <Badge status="Available" />
            </div>

            <div className="aspect-[16/10] bg-[#F2F0EA] border-b border-[#DCD9D0] relative">
              <img
                src={form.photoDataUrl}
                alt="Live preview"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-white border border-[#DCD9D0] font-mono text-[10px] font-semibold uppercase text-[#163052]">
                {user?.branch}
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="space-y-1">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
                  {getCategoryLabel(form.category)} · {user?.year} YR SENIOR
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#18181B] leading-snug">
                  {form.itemName.trim() || 'Untitled Academic Gear'}
                </h3>
              </div>

              <div className="card-stone p-2.5 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#64748B]">Branch &amp; Usage</div>
                  <div className="font-semibold text-[#18181B] mt-0.5">
                    {user?.branch} · {form.usage}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#64748B]">Meet-up Spot</div>
                  <div className="inline-flex items-center gap-1 font-medium text-[#18181B] mt-0.5">
                    <MapPin className="w-3 h-3 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                    <span>{form.meetUpSpot}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 tabular-nums">
                {isDonate ? (
                  <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#BBF7D0] font-mono text-xs font-bold text-[#15803D]">
                    ₹0 FREE
                  </span>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-[#18181B]">
                      {form.price ? formatCurrency(numericPrice) : 'Rs. --'}
                    </span>
                    {numericOriginal > 0 && (
                      <span className="text-xs text-[#64748B] line-through">
                        {formatCurrency(numericOriginal)}
                      </span>
                    )}
                  </div>
                )}
                {previewSavings > 0 && (
                  <span className="font-mono text-[10px] font-semibold text-[#15803D] bg-[#ECFDF5] border border-[#BBF7D0] px-1.5 py-0.5 rounded">
                    SAVE {formatCurrency(previewSavings)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="card-surface border-t-[3px] border-t-[#163052] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#18181B]">
              <BadgeCheck className="w-4 h-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
              <span>Senior Verification Summary</span>
            </div>

            <div className="card-stone p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Portal Scope</span>
                <span className="font-mono font-semibold text-[#18181B]">
                  {user?.gender} Portal Only
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Reg&apos;d ID</span>
                <span className="font-mono font-semibold text-[#18181B] tabular-nums">
                  {form.sellerRegId || user?.regId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Hall Ticket No.</span>
                <span className="font-mono font-semibold text-[#15803D] tabular-nums">
                  {form.hallTicketNo || 'Required below'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Time Window</span>
                <span className="font-mono text-[11px] font-medium text-[#18181B]">
                  {form.meetUpTime || 'TBD'}
                </span>
              </div>
            </div>

            {isHallTicketLocked ? (
              <div className="inline-flex w-full items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#ECFDF5] border border-[#BBF7D0] font-mono text-[10px] font-semibold text-[#15803D]">
                <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>HALL TICKET VERIFIED &amp; LOCKED</span>
              </div>
            ) : (
              <p className="text-[11px] text-[#475569] leading-relaxed">
                Your Hall Ticket locks permanently to your account after your first listing.
              </p>
            )}
          </div>
        </aside>
      </form>
    </AppShell>
  );
}
