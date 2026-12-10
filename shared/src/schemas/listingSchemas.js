/**
 * @file Strict Zod schemas for listing creation, portal queries, FIFO queue actions, inspection checklist, and OTP handover.
 * @description Rejects contact leaks before lock and enforces strict type/range bounds on listings and queues.
 * @module @necxchange/shared/schemas/listingSchemas
 */

import { z } from 'zod';
import { MAX_LIST_PAGE_SIZE } from '../clock.js';
import {
  ACADEMIC_YEARS,
  BRANCHES,
  CONTACT_EMAIL_LEAK_PATTERN,
  CONTACT_PHONE_LEAK_PATTERN,
  CONTACT_URL_LEAK_PATTERN,
  HALL_TICKET_MAX_LEN,
  HALL_TICKET_MIN_LEN,
  HALL_TICKET_PATTERN,
  LISTING_MODES,
  MAX_DESCRIPTION_LEN,
  MAX_IMAGE_DATA_URL_LEN,
  MAX_ITEM_NAME_LEN,
  MAX_NAME_LEN,
  MAX_ORIGINAL_PRICE,
  MAX_PRICE,
  MAX_QUERY_LEN,
  MEETUP_SPOTS,
  MEETUP_TIMES,
  MIN_ITEM_NAME_LEN,
  OTP_PATTERN,
  REG_ID_MIN_LEN,
  USAGE_OPTIONS,
} from '../constants.js';
import { normalizeHallTicket } from '../format.js';
import { optionalNonEmpty, strictEntityId } from './reportSchemas.js';

z.config({ jitless: true });

function containsContactLeak(value) {
  const text = String(value || '');
  return (
    CONTACT_PHONE_LEAK_PATTERN.test(text) ||
    CONTACT_EMAIL_LEAK_PATTERN.test(text) ||
    CONTACT_URL_LEAK_PATTERN.test(text)
  );
}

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
    if (containsContactLeak(val.itemName)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['itemName'],
        message: 'Remove phone numbers, emails, or URLs; details unlock only for #1 buyer.',
      });
    }
    if (containsContactLeak(val.description)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['description'],
        message: 'Remove phone numbers, emails, or URLs; details unlock only for #1 buyer.',
      });
    }
  });

export const listingQuerySchema = z.strictObject({
  branch: optionalNonEmpty(z.enum(['all', 'ALL', ...BRANCHES])),
  year: optionalNonEmpty(z.enum(['all', 'ALL', ...ACADEMIC_YEARS])),
  category: optionalNonEmpty(z.string().trim().max(MAX_NAME_LEN)),
  mode: optionalNonEmpty(z.enum(['all', 'ALL', ...LISTING_MODES])),
  status: optionalNonEmpty(z.string().trim().max(MAX_NAME_LEN)),
  search: optionalNonEmpty(z.string().trim().max(MAX_QUERY_LEN)),
  maxPrice: optionalNonEmpty(z.coerce.number().min(0).max(MAX_PRICE)),
  includeAllGenders: optionalNonEmpty(z.coerce.boolean()),
  adminVerified: optionalNonEmpty(z.boolean()),
  cursor: optionalNonEmpty(z.string().trim().max(MAX_NAME_LEN)),
  limit: optionalNonEmpty(z.coerce.number().int().min(1).max(MAX_LIST_PAGE_SIZE)),
});

export const requestItemSchema = z.strictObject({
  listingId: strictEntityId,
  verificationId: z
    .string()
    .trim()
    .transform(normalizeHallTicket)
    .pipe(z.string().min(REG_ID_MIN_LEN).max(HALL_TICKET_MAX_LEN)),
});

export const requestActionSchema = z.strictObject({
  listingId: strictEntityId,
  requestId: strictEntityId,
});

const partyChecksSchema = z.strictObject({
  matchesPhoto: z.literal(true),
  working: z.literal(true),
  noDamage: z.literal(true),
});

function hasConfirmedBuyerChecks(val) {
  const flatOk = val.matchesPhoto === true && val.working === true && val.noDamage === true;
  return flatOk || partyChecksSchema.safeParse(val.buyer).success;
}

export const inspectionSchema = z
  .strictObject({
    listingId: strictEntityId,
    matchesPhoto: z.boolean().optional(),
    working: z.boolean().optional(),
    noDamage: z.boolean().optional(),
    buyer: z.unknown().optional(),
    seller: z.unknown().optional(),
  })
  .refine(hasConfirmedBuyerChecks, {
    message:
      'Buyer must confirm all three checks (matches listing, parts complete, condition acceptable).',
  });

export const listingOnlySchema = z.strictObject({
  listingId: strictEntityId,
});

export const verifyOtpSchema = z.strictObject({
  listingId: strictEntityId,
  otp: z.string().trim().regex(OTP_PATTERN, 'Enter the 4-digit OTP from the buyer.'),
});
