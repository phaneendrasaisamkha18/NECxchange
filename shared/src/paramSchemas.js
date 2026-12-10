/**
 * @file Strict Zod governance, moderation, assistant, and route-parameter schemas.
 * @description Kept modular alongside `@necxchange/shared/schemas` to maintain small focused schema modules.
 * @module @necxchange/shared/paramSchemas
 */

import { z } from 'zod';
import {
  ENTITY_ID_PATTERN,
  MAX_FACULTY_NOTE_LEN,
  MAX_QUERY_LEN,
  MAX_REPORT_DETAILS_LEN,
  MIN_FACULTY_NOTE_LEN,
  MIN_QUERY_LEN,
  MIN_REPORT_DETAILS_LEN,
  REG_ID_MAX_LEN,
  REG_ID_MIN_LEN,
  REG_ID_PATTERN,
  REPORT_REASONS,
} from './constants.js';
import { normalizeRegId } from './format.js';

const strictEntityId = z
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
  reportId: strictEntityId.optional(),
  note: z
    .string()
    .trim()
    .min(MIN_FACULTY_NOTE_LEN, 'A written faculty note is required before submitting.')
    .max(MAX_FACULTY_NOTE_LEN),
});

export const assistantQuerySchema = z.strictObject({
  query: z.string().trim().min(MIN_QUERY_LEN).max(MAX_QUERY_LEN),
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
