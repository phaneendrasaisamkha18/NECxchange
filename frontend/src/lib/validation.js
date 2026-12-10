/**
 * @file Frontend client-side form validators for Sign Up, Login, and unrestricted Sell/Donate listings.
 * @description Validates NEC Registration ID, mobile numbers, passkeys, and listing fields cleanly.
 * @module @necxchange/frontend/lib/validation
 */

import {
  ACADEMIC_YEARS,
  BRANCHES,
  CONTACT_EMAIL_LEAK_PATTERN,
  CONTACT_PHONE_LEAK_PATTERN,
  CONTACT_URL_LEAK_PATTERN,
  GENDERS,
  HALL_TICKET_MIN_LENGTH,
  PASSKEY_MIN_LENGTH,
  PHONE_LENGTH,
  REG_ID_REQUIRED_LENGTH,
} from './constants';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from './format';

const ALPHANUMERIC_12_REGEX = /^[A-Z0-9]{12}$/;
const TEN_DIGITS_REGEX = /^\d{10}$/;

/**
 * Validate a 12-character NEC campus Registration ID.
 *
 * @param {string} value - Raw registration ID.
 * @returns {string} Validation error message or empty string.
 */
export function validateRegId(value) {
  const clean = normalizeRegId(value);
  if (!clean) {
    return 'Registration ID is required.';
  }
  if (clean.length !== REG_ID_REQUIRED_LENGTH || !ALPHANUMERIC_12_REGEX.test(clean)) {
    return 'Registration ID must be exactly 12 characters (letters and numbers only).';
  }
  return '';
}

/**
 * Validate a 10-digit student mobile contact number.
 *
 * @param {string} value - Raw phone string.
 * @returns {string} Validation error message or empty string.
 */
export function validatePhone(value) {
  const digits = normalizePhone(value);
  if (!digits) {
    return 'Phone number is required.';
  }
  if (!TEN_DIGITS_REGEX.test(digits) || digits.length !== PHONE_LENGTH) {
    return 'Phone number must be exactly 10 digits.';
  }
  return '';
}

/**
 * Validate a student login passkey length.
 *
 * @param {string} value - Raw passkey string.
 * @returns {string} Validation error message or empty string.
 */
export function validatePasskey(value) {
  if (!value) {
    return 'Passkey is required.';
  }
  if (String(value).length < PASSKEY_MIN_LENGTH) {
    return `Passkey must be at least ${PASSKEY_MIN_LENGTH} characters.`;
  }
  return '';
}

function collectIdentityErrors(form, errors) {
  const regErr = validateRegId(form.regId);
  if (regErr) {
    Object.assign(errors, { regId: regErr });
  }
  const phoneErr = validatePhone(form.phone);
  if (phoneErr) {
    Object.assign(errors, { phone: phoneErr });
  }
  const passErr = validatePasskey(form.passkey);
  if (passErr) {
    Object.assign(errors, { passkey: passErr });
  }
  if (!String(form.fullName || '').trim()) {
    Object.assign(errors, { fullName: 'Full name is required.' });
  }
}

function collectAcademicEnums(form, errors) {
  if (!GENDERS.includes(form.gender)) {
    Object.assign(errors, { gender: 'Select Male or Female.' });
  }
  if (!ACADEMIC_YEARS.includes(form.year)) {
    Object.assign(errors, { year: 'Select your academic year.' });
  }
  if (!BRANCHES.includes(form.branch)) {
    Object.assign(errors, { branch: 'Select your branch.' });
  }
}

function isBlankText(val) {
  return !String(val || '').trim();
}

function collectAcademicErrors(form, errors) {
  collectAcademicEnums(form, errors);
  if (isBlankText(form.block)) {
    Object.assign(errors, { block: 'Block is required.' });
  }
  if (isBlankText(form.classNo)) {
    Object.assign(errors, { classNo: 'Class number is required.' });
  }
  if (isBlankText(form.section)) {
    Object.assign(errors, { section: 'Section is required.' });
  }
  if (form.hallTicketNo && normalizeHallTicket(form.hallTicketNo).length < HALL_TICKET_MIN_LENGTH) {
    Object.assign(errors, {
      hallTicketNo: 'Hall Ticket No. must be at least 5 characters if provided.',
    });
  }
}

/**
 * Validate complete student sign-up payload prior to roster verification.
 *
 * @param {object} form - Controlled sign-up form state.
 * @returns {Record<string, string>} Field error map.
 */
export function validateSignUpForm(form) {
  const errors = {};
  collectIdentityErrors(form, errors);
  collectAcademicErrors(form, errors);
  return errors;
}

function isInvalidOriginalPrice(raw) {
  if (raw === '' || raw === null || raw === undefined) {
    return false;
  }
  const op = Number(raw);
  return Number.isNaN(op) || op < 0;
}

function collectPriceErrors(form, errors) {
  const price = Number(form.price);
  if (form.mode === 'Sell' && (!form.price || Number.isNaN(price) || price <= 0)) {
    Object.assign(errors, { price: 'Enter a valid selling price in Rupees (greater than 0).' });
  }
  if (isInvalidOriginalPrice(form.originalPrice)) {
    Object.assign(errors, { originalPrice: 'Original price must be a positive number.' });
  }
}

function collectSellerRoomFields(form, errors) {
  if (isBlankText(form.sellerName)) {
    Object.assign(errors, { sellerName: 'Name is required.' });
  }
  if (isBlankText(form.sellerBlock)) {
    Object.assign(errors, { sellerBlock: 'Block is required.' });
  }
  if (isBlankText(form.sellerClassNo)) {
    Object.assign(errors, { sellerClassNo: 'Class No. is required.' });
  }
  if (isBlankText(form.sellerSection)) {
    Object.assign(errors, { sellerSection: 'Section is required.' });
  }
}

function collectListingSellerErrors(form, errors) {
  const regErr = validateRegId(form.sellerRegId);
  if (regErr) {
    Object.assign(errors, { sellerRegId: regErr });
  }
  if (normalizeHallTicket(form.hallTicketNo).length < HALL_TICKET_MIN_LENGTH) {
    Object.assign(errors, { hallTicketNo: 'Hall Ticket No. is required to list items.' });
  }
  const phoneErr = validatePhone(form.sellerPhone);
  if (phoneErr) {
    Object.assign(errors, { sellerPhone: phoneErr });
  }
  collectSellerRoomFields(form, errors);
}

function hasContactDetailsLeak(text) {
  const value = String(text || '');
  return (
    CONTACT_PHONE_LEAK_PATTERN.test(value) ||
    CONTACT_EMAIL_LEAK_PATTERN.test(value) ||
    CONTACT_URL_LEAK_PATTERN.test(value)
  );
}

function collectItemTextErrors(form, errors) {
  if (!String(form.itemName || '').trim()) {
    Object.assign(errors, { itemName: 'Item name is required.' });
  } else if (hasContactDetailsLeak(form.itemName)) {
    Object.assign(errors, {
      itemName: 'Remove phone numbers, emails, or URLs; details unlock only for #1 buyer.',
    });
  }
  if (hasContactDetailsLeak(form.description)) {
    Object.assign(errors, {
      description: 'Remove phone numbers, emails, or URLs; details unlock only for #1 buyer.',
    });
  }
}

/**
 * Validate unrestricted Sell/Donate gear form without requiring a locked category dropdown.
 *
 * @param {object} form - Listing creation state.
 * @returns {Record<string, string>} Field error map.
 */
export function validateListingForm(form) {
  const errors = {};
  collectItemTextErrors(form, errors);
  if (!form.usage) {
    Object.assign(errors, { usage: 'Usage duration is required.' });
  }
  collectPriceErrors(form, errors);
  collectListingSellerErrors(form, errors);
  if (!form.meetUpSpot) {
    Object.assign(errors, { meetUpSpot: 'Select a campus meet-up spot.' });
  }
  if (!String(form.meetUpTime || '').trim()) {
    Object.assign(errors, { meetUpTime: 'Select or enter a meet-up time.' });
  }
  return errors;
}
