/**
 * @file Strict Zod schemas for reports, emergency escalations, faculty actions, advisor/history queries, and route params.
 * @description Enforces allow-listed enum values, strict keys, and safe ID formats across governance routes.
 * @module @necxchange/shared/schemas/reportSchemas
 */

import { z } from 'zod';
import {
  ACADEMIC_YEARS,
  BRANCHES,
  ENTITY_ID_PATTERN,
  LISTING_MODES,
  LISTING_STATUSES,
  MAX_FACULTY_NOTE_LEN,
  MAX_NAME_LEN,
  MAX_QUERY_LEN,
  MAX_REPORT_DETAILS_LEN,
  MIN_FACULTY_NOTE_LEN,
  MIN_REPORT_DETAILS_LEN,
  REG_ID_MAX_LEN,
  REG_ID_MIN_LEN,
  REG_ID_PATTERN,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_URGENCY_LEVELS,
} from '../constants.js';
import { normalizeRegId } from '../format.js';

z.config({ jitless: true });

/**
 * Wrap an optional Zod schema so empty or whitespace-only strings preprocess to `undefined`.
 *
 * @param {import('zod').ZodTypeAny} schema - Inner schema validated when value is non-empty.
 * @returns {import('zod').ZodTypeAny} Optional schema ignoring empty string inputs.
 */
export function optionalNonEmpty(schema) {
  return z.preprocess(
    (val) => (val === null || (typeof val === 'string' && val.trim() === '') ? undefined : val),
    schema.optional()
  );
}

export const strictEntityId = z
  .string()
  .trim()
  .regex(ENTITY_ID_PATTERN, 'Invalid entity identifier format.');

const strictRegId = z
  .string()
  .transform(normalizeRegId)
  .refine(
    (val) =>
      val.length >= REG_ID_MIN_LEN && val.length <= REG_ID_MAX_LEN && REG_ID_PATTERN.test(val),
    {
      message: 'Enter a valid NEC Registration ID (e.g., 22NEC0000501).',
    }
  );

export const submitReportSchema = z.strictObject({
  listingId: strictEntityId,
  reportedUserId: strictEntityId,
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().min(MIN_REPORT_DETAILS_LEN).max(MAX_REPORT_DETAILS_LEN),
});

export const needHelpSchema = z.strictObject({
  listingId: strictEntityId,
  details: z.string().trim().max(MAX_REPORT_DETAILS_LEN).optional().default(''),
});

export const adminCaseActionSchema = z.strictObject({
  reportId: strictEntityId,
  note: z
    .string()
    .trim()
    .min(MIN_FACULTY_NOTE_LEN, 'A written faculty note is required before submitting.')
    .max(MAX_FACULTY_NOTE_LEN),
});

export const suspendUserSchema = z.strictObject({
  userId: strictEntityId,
  reportId: optionalNonEmpty(strictEntityId),
  note: z
    .string()
    .trim()
    .min(MIN_FACULTY_NOTE_LEN, 'A written faculty note is required before submitting.')
    .max(MAX_FACULTY_NOTE_LEN),
});

export const assistantQuerySchema = z.strictObject({
  query: optionalNonEmpty(z.string().trim().max(MAX_QUERY_LEN)).default(''),
  branch: optionalNonEmpty(z.enum(['all', 'ALL', ...BRANCHES])),
  year: optionalNonEmpty(z.enum(['all', 'ALL', ...ACADEMIC_YEARS])),
  category: optionalNonEmpty(z.string().trim().max(MAX_NAME_LEN)),
  mode: optionalNonEmpty(z.enum(['all', 'ALL', ...LISTING_MODES])),
});

export const historyQuerySchema = z.strictObject({
  status: optionalNonEmpty(z.enum(['all', 'ALL', ...LISTING_STATUSES])),
  mode: optionalNonEmpty(z.enum(['all', 'ALL', ...LISTING_MODES])),
  branch: optionalNonEmpty(z.enum(['all', 'ALL', ...BRANCHES])),
  year: optionalNonEmpty(z.enum(['all', 'ALL', ...ACADEMIC_YEARS])),
});

export const reportQuerySchema = z.strictObject({
  status: optionalNonEmpty(z.enum(['all', 'ALL', ...REPORT_STATUSES])),
  urgency: optionalNonEmpty(z.enum(['all', 'ALL', ...REPORT_URGENCY_LEVELS])),
  branch: optionalNonEmpty(z.enum(['all', 'ALL', ...BRANCHES])),
  year: optionalNonEmpty(z.enum(['all', 'ALL', ...ACADEMIC_YEARS])),
  search: optionalNonEmpty(z.string().trim().max(MAX_QUERY_LEN)),
});

export const idParamSchema = z.strictObject({ id: strictEntityId });
export const queueActionParamsSchema = z.strictObject({
  id: strictEntityId,
  reqId: strictEntityId,
});
export const reportIdParamSchema = z.strictObject({ reportId: strictEntityId });
export const userIdParamSchema = z.strictObject({ userId: strictEntityId });
export const regIdParamSchema = z.strictObject({ regId: strictRegId });
export const sweepClockSchema = z.strictObject({
  nowMs: z.coerce.number().int().positive().optional(),
});
