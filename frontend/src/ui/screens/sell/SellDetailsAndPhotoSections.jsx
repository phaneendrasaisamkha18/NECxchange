/**
 * @file Step 1 (Mode/Details) and Step 2 (Photo Picker) sections for listing campus gear.
 * @description Unrestricted title/description with automatic category inference badge.
 * @module @necxchange/frontend/ui/screens/sell/SellDetailsAndPhotoSections
 */

import { Upload } from 'lucide-react';
import { BYTES_PER_KB, SAMPLE_PHOTO_OPTIONS, USAGE_OPTIONS } from '../../../lib/constants.js';
import { getCategoryLabel } from '../../../lib/format.js';
import { estimateDataUrlBytes, getSampleGearPhoto } from '../../../lib/image.js';
import { Badge } from '../../components/Badge.jsx';
import { SelectInput, TextAreaInput, TextInput } from '../../components/FormField.jsx';

/**
 * Renders a numbered step header banner inside form sections.
 * @param {object} props - Step number, section title, and subtitle copy.
 * @returns {JSX.Element} Numbered section header.
 */
export function SellStepHeading(props) {
  const { number, title, subtitle } = props;
  return (
    <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium text-navy">
            STEP {number}
          </span>
          <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate">{subtitle}</p>}
      </div>
    </div>
  );
}

/**
 * Renders Resale Price & Original MRP numeric inputs for Sell mode.
 * @param {object} props - Form state, error object, and change callback.
 * @returns {JSX.Element} Two-column pricing row.
 */
function SellPricingFields(props) {
  const { form, errors, onUpdate } = props;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextInput
        id="sell-price"
        label="Resale Price (₹)"
        type="number"
        inputMode="numeric"
        required
        placeholder="e.g. 250"
        value={form.price}
        onChange={(event) => onUpdate('price', event.target.value)}
        error={errors.price}
      />
      <TextInput
        id="sell-original-price"
        label="Original Retail MRP (₹, Optional)"
        type="number"
        inputMode="numeric"
        placeholder="e.g. 650"
        value={form.originalPrice}
        onChange={(event) => onUpdate('originalPrice', event.target.value)}
        error={errors.originalPrice}
      />
    </div>
  );
}

/**
 * Renders mode switcher pills alongside the live auto-tagged category pill.
 * @param {object} props - Current mode, inferred canonical category, and switcher handler.
 * @returns {JSX.Element} Toggle bar element.
 */
function SellModeHeaderRow(props) {
  const { mode, inferredCategory, onModeSwitch } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex rounded-lg border border-hairline bg-paper p-1">
        {['Sell', 'Donate'].map((modeOpt) => (
          <button
            key={modeOpt}
            type="button"
            onClick={() => onModeSwitch(modeOpt)}
            className={`min-h-[44px] rounded-md px-4 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal sm:min-h-[36px] ${
              mode === modeOpt ? 'bg-navy text-white' : 'text-slate hover:text-ink'
            }`}
          >
            {modeOpt === 'Donate' ? '₹0 Donate Free' : 'Fair Campus Resale'}
          </button>
        ))}
      </div>
      <Badge tone="teal" mono>
        Auto-tagged: {getCategoryLabel(inferredCategory)}
      </Badge>
    </div>
  );
}

/**
 * Renders Step 1: Sell vs Donate toggle, unrestricted title + description, usage, and pricing.
 * @param {object} props - Form state, inferred category, validation errors, and update handlers.
 * @returns {JSX.Element} Listing details section.
 */
export function SellModeDetailsSection(props) {
  const { form, inferredCategory, errors, onUpdate, onModeSwitch } = props;

  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <SellStepHeading
        number="01"
        title="Item Details & Listing Mode"
        subtitle="List any NEC academic gear (Sell or ₹0 Donation) — category tags are matched automatically."
      />
      <SellModeHeaderRow
        mode={form.mode}
        inferredCategory={inferredCategory}
        onModeSwitch={onModeSwitch}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextInput
          id="sell-item-name"
          label="Item Name / Title"
          required
          placeholder="e.g. Omega Mini Drafter, Lab Coat, Casio fx-991"
          value={form.itemName}
          onChange={(event) => onUpdate('itemName', event.target.value)}
          error={errors.itemName}
        />
        <SelectInput
          id="sell-usage"
          label="Usage / Semester Condition"
          required
          value={form.usage}
          onChange={(event) => onUpdate('usage', event.target.value)}
          options={USAGE_OPTIONS}
          error={errors.usage}
        />
      </div>
      {form.mode !== 'Donate' && (
        <SellPricingFields form={form} errors={errors} onUpdate={onUpdate} />
      )}
      <TextAreaInput
        id="sell-description"
        label="Condition & Handover Notes"
        placeholder="Mention missing clips/caps, semester used, or branch relevance..."
        value={form.description}
        onChange={(event) => onUpdate('description', event.target.value)}
        error={errors.description}
      />
    </div>
  );
}

/**
 * Renders Step 2: photo file upload compression preview and quick sample switcher.
 * @param {object} props - Photo Data URL, status text, upload error, and selection callbacks.
 * @returns {JSX.Element} Gear photo picker section.
 */
export function SellPhotoSection(props) {
  const { photoDataUrl, photoInfo, photoError, onFileChange, onPickSample } = props;
  const approxKb = Math.max(1, Math.round(estimateDataUrlBytes(photoDataUrl) / BYTES_PER_KB));

  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <SellStepHeading
        number="02"
        title="Gear Photo (Max 300 KB)"
        subtitle="Upload a photo (auto-compressed) or pick a sample category image."
      />
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
        <div className="aspect-[16/10] overflow-hidden rounded-lg border border-hairline bg-paper sm:col-span-4">
          <img
            src={photoDataUrl}
            alt="Selected gear preview"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="space-y-3 sm:col-span-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-navy bg-paper px-3.5 py-2 text-xs font-semibold text-navy focus-within:ring-2 focus-within:ring-teal hover:bg-vellum">
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Upload &amp; Compress Photo</span>
              <input type="file" accept="image/*" onChange={onFileChange} className="sr-only" />
            </label>
            <span className="font-mono text-xs tabular-nums text-slate">
              {photoInfo} ({approxKb} KB)
            </span>
          </div>
          {photoError && <p className="text-xs font-medium text-crimson">{photoError}</p>}
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PHOTO_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onPickSample(opt, getSampleGearPhoto(opt.id))}
                className="min-h-[44px] rounded border border-rule-strong bg-white px-2.5 py-1 text-xs font-medium text-ink hover:border-teal hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal sm:min-h-[34px]"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
