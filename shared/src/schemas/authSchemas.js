/**
 * @file Strict Zod schemas for student sign-up, login, passkey reset, demo switch, admin PIN, and CSV roster import.
 * @description Rejects unknown keys and normalizes NEC Registration IDs, phone numbers, and Hall Tickets.
 * @module @necxchange/shared/schemas/authSchemas
 */

import { z } from 'zod';
import {
  ACADEMIC_YEARS,
  BLOCKS,
  BRANCHES,
  CLASS_NO_MAX_LEN,
  CLASS_NO_MIN_LEN,
  GENDERS,
  HALL_TICKET_MAX_LEN,
  HALL_TICKET_MIN_LEN,
  HALL_TICKET_PATTERN,
  MAX_CSV_BYTES,
  MAX_NAME_LEN,
  MAX_PASSKEY_LEN,
  MIN_NAME_LEN,
  MIN_PASSKEY_LEN,
  OTP_PATTERN,
  PHONE_PATTERN,
  REG_ID_MAX_LEN,
  REG_ID_MIN_LEN,
  REG_ID_PATTERN,
  SECTION_MAX_LEN,
  SECTION_MIN_LEN,
} from '../constants.js';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from '../format.js';
import { strictEntityId } from './reportSchemas.js';

z.config({ jitless: true });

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
  userId: strictEntityId,
});

export const adminPinSchema = z.strictObject({
  pin: z.string().trim().min(MIN_PASSKEY_LEN).max(MAX_PASSKEY_LEN),
});

export const rosterCsvSchema = z.strictObject({
  csvText: z
    .string()
    .min(1, 'CSV content is empty.')
    .max(MAX_CSV_BYTES, 'CSV file exceeds the 1 MB limit.'),
});
