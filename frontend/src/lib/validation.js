import { ACADEMIC_YEARS, BRANCHES, GENDERS } from './constants';
import { normalizeHallTicket, normalizePhone, normalizeRegId } from './format';

export function validateRegId(value) {
  const clean = normalizeRegId(value);
  if (!clean) return 'Registration ID is required.';
  if (clean.length !== 12 || !/^[A-Z0-9]{12}$/.test(clean)) {
    return 'Registration ID must be exactly 12 characters (letters and numbers only).';
  }
  return '';
}

export function validatePhone(value) {
  const digits = normalizePhone(value);
  if (!digits) return 'Phone number is required.';
  if (!/^[6-9]\d{9}$/.test(digits) && !/^\d{10}$/.test(digits)) {
    return 'Enter a valid 10-digit mobile number.';
  }
  if (digits.length !== 10) return 'Phone number must be exactly 10 digits.';
  return '';
}

export function validatePasskey(value) {
  if (!value) return 'Passkey is required.';
  if (String(value).length < 6) return 'Passkey must be at least 6 characters.';
  return '';
}

export function validateSignUpForm(form) {
  const errors = {};
  const regErr = validateRegId(form.regId);
  if (regErr) errors.regId = regErr;

  const phoneErr = validatePhone(form.phone);
  if (phoneErr) errors.phone = phoneErr;

  const passErr = validatePasskey(form.passkey);
  if (passErr) errors.passkey = passErr;

  if (!String(form.fullName || '').trim()) {
    errors.fullName = 'Full name is required.';
  }
  if (!GENDERS.includes(form.gender)) {
    errors.gender = 'Select Male or Female.';
  }
  if (!ACADEMIC_YEARS.includes(form.year)) {
    errors.year = 'Select your academic year.';
  }
  if (!BRANCHES.includes(form.branch)) {
    errors.branch = 'Select your branch.';
  }
  if (!String(form.block || '').trim()) {
    errors.block = 'Block is required.';
  }
  if (!String(form.classNo || '').trim()) {
    errors.classNo = 'Class number is required.';
  }
  if (!String(form.section || '').trim()) {
    errors.section = 'Section is required.';
  }
  if (form.hallTicketNo && normalizeHallTicket(form.hallTicketNo).length < 5) {
    errors.hallTicketNo = 'Hall Ticket No. must be at least 5 characters if provided.';
  }
  return errors;
}

export function validateListingForm(form) {
  const errors = {};
  if (!String(form.itemName || '').trim()) {
    errors.itemName = 'Item name is required.';
  }
  if (!form.category) {
    errors.category = 'Category is required.';
  }
  if (!form.usage) {
    errors.usage = 'Usage duration is required.';
  }
  if (form.mode === 'Sell') {
    const p = Number(form.price);
    if (!form.price || Number.isNaN(p) || p <= 0) {
      errors.price = 'Enter a valid selling price in Rupees (greater than 0).';
    }
  }
  if (
    form.originalPrice !== '' &&
    form.originalPrice !== null &&
    form.originalPrice !== undefined
  ) {
    const op = Number(form.originalPrice);
    if (Number.isNaN(op) || op < 0) {
      errors.originalPrice = 'Original price must be a positive number.';
    }
  }
  const regErr = validateRegId(form.sellerRegId);
  if (regErr) errors.sellerRegId = regErr;

  if (
    !String(form.hallTicketNo || '').trim() ||
    normalizeHallTicket(form.hallTicketNo).length < 5
  ) {
    errors.hallTicketNo = 'Hall Ticket No. is required to list items.';
  }
  if (!String(form.sellerName || '').trim()) {
    errors.sellerName = 'Name is required.';
  }
  if (!String(form.sellerBlock || '').trim()) {
    errors.sellerBlock = 'Block is required.';
  }
  if (!String(form.sellerClassNo || '').trim()) {
    errors.sellerClassNo = 'Class No. is required.';
  }
  if (!String(form.sellerSection || '').trim()) {
    errors.sellerSection = 'Section is required.';
  }
  const phoneErr = validatePhone(form.sellerPhone);
  if (phoneErr) errors.sellerPhone = phoneErr;

  if (!form.meetUpSpot) {
    errors.meetUpSpot = 'Select a campus meet-up spot.';
  }
  if (!String(form.meetUpTime || '').trim()) {
    errors.meetUpTime = 'Select or enter a meet-up time.';
  }
  return errors;
}
