/**
 * @file Barrel export for domain-split Zod schemas (`authSchemas`, `listingSchemas`, `reportSchemas`) and JSDoc typedefs.
 * @description Preserves identical public exports for `@necxchange/shared` while keeping each schema module compact.
 * @module @necxchange/shared/schemas
 */

/**
 * @typedef {object} User
 * @property {string} id - Internal user identifier.
 * @property {string} regId - Verified 12-character NEC Registration ID.
 * @property {string} phone - 10-digit mobile number.
 * @property {string} fullName - Student display name.
 * @property {'Male'|'Female'} gender - Isolated campus portal gender.
 * @property {'1st'|'2nd'|'3rd'|'4th'} year - Academic year.
 * @property {string} branch - Engineering department.
 * @property {string} block - Campus block.
 * @property {string} classNo - Classroom number.
 * @property {string} section - Section code.
 * @property {string} hallTicketNo - Verified Hall Ticket number (2nd-4th yr).
 * @property {boolean} hallTicketLocked - Whether Hall Ticket is permanently locked.
 * @property {string|null} suspendedUntil - ISO UTC end of active 2-month suspension.
 * @property {string|null} requestBlockedUntil - ISO UTC end of 7-day wrong-OTP block.
 * @property {string} createdAt - ISO UTC creation timestamp.
 */

/**
 * @typedef {object} Handover
 * @property {{ matchesPhoto: boolean, working: boolean, noDamage: boolean, confirmedAt: string|null }} seller - Seller inspection state.
 * @property {{ matchesPhoto: boolean, working: boolean, noDamage: boolean, confirmedAt: string|null }} buyer - Buyer inspection state.
 */

/**
 * @typedef {object} Listing
 * @property {string} id - Listing identifier.
 * @property {string} sellerId - Owner user ID.
 * @property {string} sellerName - Owner name.
 * @property {'Male'|'Female'} sellerGender - Gender portal scope.
 * @property {string} sellerBranch - Seller engineering branch.
 * @property {string} itemName - Custom free-text academic gear title.
 * @property {string} category - Inferred canonical gear category.
 * @property {string} description - Condition details.
 * @property {number} price - Selling price (`0` when Donate).
 * @property {number} originalPrice - Optional original retail price.
 * @property {'Sell'|'Donate'} mode - Exchange mode.
 * @property {string} status - Lifecycle state (`Available`|`Fixed/Locked`|`Sold`|`Donated`|`Removed`).
 * @property {string|null} lockedRequestId - Active `#1` request ID when locked.
 * @property {string|null} lockedBuyerId - Active `#1` buyer ID when locked.
 * @property {string|null} lockedAt - ISO UTC timestamp when lock began.
 * @property {string|null} [lockExpiresAt] - Authoritative ISO UTC lock expiry timestamp.
 * @property {Handover|null} [inspection] - Dual 3-point checklist state.
 * @property {string|null} [otpExpiresAt] - ISO UTC OTP expiration timestamp.
 * @property {string} createdAt - ISO UTC creation timestamp.
 */

/**
 * @typedef {object} QueueEntry
 * @property {string} id - Request identifier.
 * @property {string} listingId - Target listing ID.
 * @property {string} buyerId - Requesting student ID.
 * @property {string} buyerRegId - Requesting student Registration ID.
 * @property {string} buyerName - Requesting student display name.
 * @property {number} position - 1-based FIFO rank.
 * @property {'pending'|'locked'|'completed'|'cancelled'|'rejected'|'expired'} status - Request state.
 * @property {string} createdAt - ISO UTC join timestamp.
 * @property {string} updatedAt - ISO UTC update timestamp.
 */

/**
 * @typedef {object} Report
 * @property {string} id - Case report identifier.
 * @property {string} listingId - Related listing ID.
 * @property {string} reporterId - Submitting student ID.
 * @property {string} reportedUserId - Accused student ID.
 * @property {string} reason - Conduct category.
 * @property {string} details - Sanitized narrative.
 * @property {'High'|'Medium'} urgency - Automated severity classification.
 * @property {'Open'|'Resolved'} status - Case status.
 * @property {string} createdAt - ISO UTC submission timestamp.
 */

/**
 * @typedef {object} ApiResult
 * @property {boolean} ok - True when operation succeeded.
 * @property {unknown} data - Response payload or null.
 * @property {string|null} error - Safe client-facing error message or null.
 * @property {string} [code] - Machine-readable error code.
 * @property {string} [serverNow] - Authoritative server UTC ISO timestamp.
 */

/**
 * @typedef {object} Page
 * @property {Array<unknown>} items - Current slice items.
 * @property {number} limit - Requested page size.
 * @property {string|null} nextCursor - Opaque cursor for subsequent slice.
 * @property {number} total - Total matching records.
 */

export * from './schemas/authSchemas.js';
export * from './schemas/listingSchemas.js';
export {
  adminCaseActionSchema,
  assistantQuerySchema,
  historyQuerySchema,
  idParamSchema,
  needHelpSchema,
  optionalNonEmpty,
  queueActionParamsSchema,
  regIdParamSchema,
  reportIdParamSchema,
  reportQuerySchema,
  submitReportSchema,
  suspendUserSchema,
  sweepClockSchema,
  userIdParamSchema,
} from './schemas/reportSchemas.js';
