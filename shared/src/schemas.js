/**
 * @file Strict Zod schemas for all API requests, auth payloads, listings, handovers, and moderation actions.
 * @description Rejects unknown keys (strictObject) and bounds all string, numeric, and array inputs.
 * @module @necxchange/shared/schemas
 */

import { z } from 'zod';
import {
  ACADEMIC_YEARS,
  ADMIN_DEMO_PIN,
  BLOCKS,
  BRANCHES,
  CLASS_NO_MAX_LEN,
  CLASS_NO_MIN_LEN,
  GENDERS,
  HALL_TICKET_MAX_LEN,
  HALL_TICKET_MIN_LEN,
  HALL_TICKET_PATTERN,
  LISTING_MODES,
  MAX_CSV_BYTES,
  MAX_DESCRIPTION_LEN,
  MAX_FACULTY_NOTE_LEN,
  MAX_IMAGE_DATA_URL_LEN,
  MAX_ITEM_NAME_LEN,
  MAX_NAME_LEN,
  MAX_ORIGINAL_PRICE,
  MAX_PASSKEY_LEN,
  MAX_PRICE,
  MAX_QUERY_LEN,
  MAX_REPORT_DETAILS_LEN,
  MEETUP_SPOTS,
  MEETUP_TIMES,
  MIN_FACULTY_NOTE_LEN,
  MIN_ITEM_NAME_LEN,
  MIN_NAME_LEN,
  MIN_PASSKEY_LEN,
  MIN_QUERY_LEN,
  MIN_REPORT_DETAILS_LEN,
  OTP_PATTERN,
  PHONE_PATTERN,
  REG_ID_MAX_LEN,
  REG_ID_MIN_LEN,
  REG_ID_PATTERN,
  REPORT_REASONS,
  SECTION_MAX_LEN,
  SECTION_MIN_LEN,
  USAGE_OPTIONS,
} from './constants.js';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from './format.js';

const regIdField = z
  .string()
  .transform(normalizeRegId)
  .refine(
    (val) =>
      val.length >= REG_ID_MIN_LEN && val.length <= REG_ID_MAX_LEN && REG_ID_PATTERN.test(val),
    {
      message: 'Enter a valid NEC Registration ID (e.g., 22NEC0000501).',
    }
  );

const phoneField = z
  .string()
  .transform(normalizePhone)
  .refine((val) => PHONE_PATTERN.test(val), {
    message: 'Enter a valid 10-digit Indian mobile number.',
  });

const passkeyField = z
  .string()
  .min(MIN_PASSKEY_LEN, `Passkey must be at least ${MIN_PASSKEY_LEN} characters.`)
  .max(MAX_PASSKEY_LEN, `Passkey must be at most ${MAX_PASSKEY_LEN} characters.`);

const idField = z.string().trim().min(1).max(MAX_NAME_LEN);

export const signUpSchema = z.strictObject({
  regId: regIdField,
  phone: phoneField,
  fullName: z.string().trim().min(MIN_NAME_LEN).max(MAX_NAME_LEN),
  passkey: passkeyField,
  gender: z.enum(GENDERS).optional(),
  year: z.enum(ACADEMIC_YEARS).optional(),
  branch: z.enum(BRANCHES).optional(),
  block: z.enum(BLOCKS),
  classNo: z.string().trim().min(CLASS_NO_MIN_LEN).max(CLASS_NO_MAX_LEN),
  section: z.string().trim().min(SECTION_MIN_LEN).max(SECTION_MAX_LEN),
  hallTicketNo: z
    .string()
    .optional()
    .default('')
    .transform(normalizeHallTicket)
    .refine(
      (val) =>
        !val ||
        (val.length >= HALL_TICKET_MIN_LEN &&
          val.length <= HALL_TICKET_MAX_LEN &&
          HALL_TICKET_PATTERN.test(val)),
      { message: 'Invalid Hall Ticket format.' }
    ),
});

export const loginSchema = z.strictObject({
  regId: regIdField,
  passkey: passkeyField,
});

export const resetRequestSchema = z.strictObject({
  regId: regIdField,
  phone: phoneField,
});

export const resetVerifySchema = z.strictObject({
  regId: regIdField,
  otp: z.string().trim().regex(OTP_PATTERN, 'Enter the 4-digit OTP.'),
});

export const resetPasskeySchema = z.strictObject({
  regId: regIdField,
  otp: z.string().trim().regex(OTP_PATTERN, 'Enter the 4-digit OTP.'),
  newPasskey: passkeyField,
});

export const demoSwitchSchema = z.strictObject({
  userId: idField,
});

export const adminPinSchema = z.strictObject({
  pin: z
    .string()
    .trim()
    .min(MIN_PASSKEY_LEN)
    .max(ADMIN_DEMO_PIN.length + SECTION_MAX_LEN),
});

export const rosterCsvSchema = z.strictObject({
  csvText: z
    .string()
    .min(1, 'CSV content is empty.')
    .max(MAX_CSV_BYTES, 'CSV file exceeds the 1 MB limit.'),
});

export const createListingSchema = z
  .strictObject({
    itemName: z.string().trim().min(MIN_ITEM_NAME_LEN).max(MAX_ITEM_NAME_LEN),
    description: z.string().trim().max(MAX_DESCRIPTION_LEN).optional().default(''),
    mode: z.enum(LISTING_MODES),
    price: z.coerce.number().min(0).max(MAX_PRICE).optional().default(0),
    originalPrice: z.coerce.number().min(0).max(MAX_ORIGINAL_PRICE).optional().default(0),
    usage: z.enum(USAGE_OPTIONS),
    meetUpSpot: z.enum(MEETUP_SPOTS),
    meetUpTime: z.enum(MEETUP_TIMES),
    photoDataUrl: z.string().trim().max(MAX_IMAGE_DATA_URL_LEN).optional().default(''),
    hallTicketNo: z
      .string()
      .optional()
      .default('')
      .transform(normalizeHallTicket)
      .refine(
        (val) =>
          !val ||
          (val.length >= HALL_TICKET_MIN_LEN &&
            val.length <= HALL_TICKET_MAX_LEN &&
            HALL_TICKET_PATTERN.test(val)),
        { message: 'Invalid Hall Ticket format.' }
      ),
  })
  .superRefine((val, ctx) => {
    if (val.mode === 'Sell' && (!Number.isFinite(val.price) || val.price <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['price'],
        message: 'Resale price must be greater than Rs. 0.',
      });
    }
  });

export const listingQuerySchema = z.strictObject({
  branch: z.enum(['all', 'ALL', ...BRANCHES]).optional(),
  category: z.string().trim().max(MAX_NAME_LEN).optional(),
  mode: z.enum(['all', 'ALL', ...LISTING_MODES]).optional(),
  status: z.string().trim().max(MAX_NAME_LEN).optional(),
  search: z.string().trim().max(MAX_QUERY_LEN).optional(),
  maxPrice: z.coerce.number().min(0).max(MAX_PRICE).optional(),
  includeAllGenders: z.coerce.boolean().optional(),
  adminVerified: z.boolean().optional(),
});

export const requestItemSchema = z.strictObject({
  listingId: idField,
  verificationId: z
    .string()
    .trim()
    .transform(normalizeHallTicket)
    .pipe(z.string().min(REG_ID_MIN_LEN).max(HALL_TICKET_MAX_LEN)),
});

export const requestActionSchema = z.strictObject({
  listingId: idField,
  requestId: idField,
});

export const inspectionSchema = z.strictObject({
  listingId: idField,
  matchesPhoto: z.literal(true),
  working: z.literal(true),
  noDamage: z.literal(true),
});

export const listingOnlySchema = z.strictObject({
  listingId: idField,
});

export const verifyOtpSchema = z.strictObject({
  listingId: idField,
  otp: z.string().trim().regex(OTP_PATTERN, 'Enter the 4-digit OTP from the buyer.'),
});

export const submitReportSchema = z.strictObject({
  listingId: idField,
  reportedUserId: idField,
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().min(MIN_REPORT_DETAILS_LEN).max(MAX_REPORT_DETAILS_LEN),
});

export const needHelpSchema = z.strictObject({
  listingId: idField,
  details: z.string().trim().max(MAX_REPORT_DETAILS_LEN).optional().default(''),
});

export const adminCaseActionSchema = z.strictObject({
  reportId: idField,
  note: z
    .string()
    .trim()
    .min(MIN_FACULTY_NOTE_LEN, 'A written faculty note is required before submitting.')
    .max(MAX_FACULTY_NOTE_LEN),
});

export const suspendUserSchema = z.strictObject({
  userId: idField,
  reportId: idField.optional(),
  note: z
    .string()
    .trim()
    .min(MIN_FACULTY_NOTE_LEN, 'A written faculty note is required before submitting.')
    .max(MAX_FACULTY_NOTE_LEN),
});

export const assistantQuerySchema = z.strictObject({
  query: z.string().trim().min(MIN_QUERY_LEN).max(MAX_QUERY_LEN),
});

export const sweepClockSchema = z.strictObject({
  nowMs: z.coerce.number().int().positive().optional(),
});
