import { ADMIN_DEMO_PIN } from '../lib/constants';
import { formatDate, normalizeHallTicket, normalizePhone, normalizeRegId } from '../lib/format';
import {
  validatePasskey,
  validatePhone,
  validateRegId,
  validateSignUpForm,
} from '../lib/validation';
import { generateFourDigitOtp, generateId, sha256 } from './cryptoService';
import {
  readAdminUnlocked,
  readDb,
  readResetOtpMap,
  readSessionUserId,
  writeAdminUnlocked,
  writeDb,
  writeResetOtpMap,
  writeSessionUserId,
} from './storage';

export function sanitizeUser(user) {
  if (!user) return null;
  const { passkeyHash, ...safe } = user;
  return safe;
}

export function reconcileSuspension(db, user) {
  if (!user || !user.suspendedUntil) return false;
  const end = new Date(user.suspendedUntil).getTime();
  if (Number.isNaN(end) || end <= Date.now()) {
    user.suspendedUntil = null;
    db.notifications.unshift({
      id: generateId('notif'),
      userId: user.id,
      type: 'system',
      title: 'Account Restored',
      message: 'Your 2-month suspension period has ended. Your account is active again.',
      listingId: null,
      otpCode: null,
      read: false,
      createdAt: new Date().toISOString(),
    });
    writeDb(db);
    return false;
  }
  return true;
}

export async function signUp(payload) {
  const clean = {
    ...payload,
    regId: normalizeRegId(payload.regId),
    phone: normalizePhone(payload.phone),
    hallTicketNo: normalizeHallTicket(payload.hallTicketNo),
    fullName: String(payload.fullName || '').trim(),
    block: String(payload.block || '').trim(),
    classNo: String(payload.classNo || '').trim(),
    section: String(payload.section || '')
      .trim()
      .toUpperCase(),
  };

  const errors = validateSignUpForm(clean);
  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0];
    return { ok: false, data: { errors }, error: firstMsg };
  }

  const db = readDb();

  const existingByReg = db.users.find((u) => u.regId === clean.regId);
  if (existingByReg) {
    if (reconcileSuspension(db, existingByReg)) {
      return {
        ok: false,
        data: null,
        error: `Registration ID ${clean.regId} is suspended until ${formatDate(
          existingByReg.suspendedUntil
        )}. Sign-up is blocked during suspension.`,
      };
    }
    return {
      ok: false,
      data: { errors: { regId: 'An account with this Registration ID already exists.' } },
      error: 'An account with this Registration ID already exists.',
    };
  }

  const existingByPhone = db.users.find((u) => u.phone === clean.phone);
  if (existingByPhone) {
    if (reconcileSuspension(db, existingByPhone)) {
      return {
        ok: false,
        data: null,
        error: `Phone number ${clean.phone} is linked to an account suspended until ${formatDate(
          existingByPhone.suspendedUntil
        )}. Sign-up is blocked during suspension.`,
      };
    }
    return {
      ok: false,
      data: { errors: { phone: 'An account with this 10-digit phone number already exists.' } },
      error: 'An account with this 10-digit phone number already exists.',
    };
  }

  const passkeyHash = await sha256(clean.passkey);
  const newUser = {
    id: generateId('usr'),
    regId: clean.regId,
    phone: clean.phone,
    passkeyHash,
    fullName: clean.fullName,
    gender: clean.gender,
    year: clean.year,
    branch: clean.branch,
    block: clean.block,
    classNo: clean.classNo,
    section: clean.section,
    hallTicketNo: clean.hallTicketNo || '',
    hallTicketLocked: Boolean(clean.hallTicketNo),
    suspendedUntil: null,
    requestBlockedUntil: null,
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  writeDb(db);
  writeSessionUserId(newUser.id);

  return {
    ok: true,
    data: { user: sanitizeUser(newUser) },
    error: null,
  };
}

export async function login({ regId, passkey }) {
  const cleanRegId = normalizeRegId(regId);
  const regErr = validateRegId(cleanRegId);
  if (regErr) {
    return { ok: false, data: null, error: regErr };
  }
  if (!passkey) {
    return { ok: false, data: null, error: 'Passkey is required.' };
  }

  const db = readDb();
  const user = db.users.find((u) => u.regId === cleanRegId);
  if (!user) {
    return { ok: false, data: null, error: 'No student account found for that Registration ID.' };
  }

  const hash = await sha256(passkey);
  if (hash !== user.passkeyHash) {
    return { ok: false, data: null, error: 'Incorrect passkey. Try again or use Forgot Passkey.' };
  }

  if (reconcileSuspension(db, user)) {
    return {
      ok: false,
      data: { suspendedUntil: user.suspendedUntil },
      error: `Account suspended until ${formatDate(
        user.suspendedUntil
      )} following a Faculty Anti-Ragging review. Login is blocked until that date.`,
    };
  }

  writeSessionUserId(user.id);
  return {
    ok: true,
    data: { user: sanitizeUser(user) },
    error: null,
  };
}

export async function logout() {
  writeSessionUserId(null);
  return { ok: true, data: { loggedOut: true }, error: null };
}

export async function getSessionUser() {
  const userId = readSessionUserId();
  if (!userId) {
    return { ok: true, data: { user: null }, error: null };
  }
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    writeSessionUserId(null);
    return { ok: true, data: { user: null }, error: null };
  }
  if (reconcileSuspension(db, user)) {
    writeSessionUserId(null);
    return {
      ok: false,
      data: { user: null },
      error: `Your account has been suspended until ${formatDate(user.suspendedUntil)}.`,
    };
  }
  return { ok: true, data: { user: sanitizeUser(user) }, error: null };
}

export async function requestOtpForReset({ regId, phone }) {
  const cleanRegId = normalizeRegId(regId);
  const cleanPhone = normalizePhone(phone);

  const regErr = validateRegId(cleanRegId);
  if (regErr) return { ok: false, data: null, error: regErr };

  const phoneErr = validatePhone(cleanPhone);
  if (phoneErr) return { ok: false, data: null, error: phoneErr };

  const db = readDb();
  const user = db.users.find((u) => u.regId === cleanRegId && u.phone === cleanPhone);
  if (!user) {
    return {
      ok: false,
      data: null,
      error: 'Registration ID and phone number do not match any NEC student account.',
    };
  }

  if (reconcileSuspension(db, user)) {
    return {
      ok: false,
      data: null,
      error: `Account is suspended until ${formatDate(user.suspendedUntil)}. Passkey reset is blocked.`,
    };
  }

  const otp = generateFourDigitOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const map = readResetOtpMap();
  map[cleanRegId] = { otp, expiresAt, verified: false };
  writeResetOtpMap(map);

  return {
    ok: true,
    data: { otp, expiresAt, regId: cleanRegId },
    error: null,
  };
}

export async function verifyResetOtp({ regId, otp }) {
  const cleanRegId = normalizeRegId(regId);
  const cleanOtp = String(otp || '').trim();
  if (!/^\d{4}$/.test(cleanOtp)) {
    return { ok: false, data: null, error: 'Enter the 4-digit OTP.' };
  }

  const map = readResetOtpMap();
  const entry = map[cleanRegId];
  if (!entry) {
    return { ok: false, data: null, error: 'No OTP requested for this Registration ID.' };
  }
  if (new Date(entry.expiresAt).getTime() <= Date.now()) {
    return { ok: false, data: null, error: 'Reset OTP has expired. Request a new one.' };
  }
  if (entry.otp !== cleanOtp) {
    return { ok: false, data: null, error: 'Incorrect 4-digit OTP.' };
  }

  entry.verified = true;
  map[cleanRegId] = entry;
  writeResetOtpMap(map);

  return { ok: true, data: { verified: true }, error: null };
}

export async function resetPasskey({ regId, otp, newPasskey }) {
  const cleanRegId = normalizeRegId(regId);
  const cleanOtp = String(otp || '').trim();

  const passErr = validatePasskey(newPasskey);
  if (passErr) return { ok: false, data: null, error: passErr };

  const map = readResetOtpMap();
  const entry = map[cleanRegId];
  if (!entry || entry.otp !== cleanOtp || new Date(entry.expiresAt).getTime() <= Date.now()) {
    return { ok: false, data: null, error: 'OTP verification is missing or expired.' };
  }

  const db = readDb();
  const user = db.users.find((u) => u.regId === cleanRegId);
  if (!user) {
    return { ok: false, data: null, error: 'Account not found.' };
  }

  user.passkeyHash = await sha256(newPasskey);
  writeDb(db);

  delete map[cleanRegId];
  writeResetOtpMap(map);

  return { ok: true, data: { updated: true }, error: null };
}

export async function getDemoUsers() {
  const db = readDb();
  return {
    ok: true,
    data: {
      users: db.users.map(sanitizeUser),
    },
    error: null,
  };
}

export async function quickSwitchUser(userId) {
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    return { ok: false, data: null, error: 'Demo user not found.' };
  }
  if (reconcileSuspension(db, user)) {
    return {
      ok: false,
      data: null,
      error: `${user.fullName} (${user.regId}) is currently suspended until ${formatDate(
        user.suspendedUntil
      )}.`,
    };
  }
  writeSessionUserId(user.id);
  return { ok: true, data: { user: sanitizeUser(user) }, error: null };
}

export async function verifyAdminPin({ pin }) {
  if (String(pin || '').trim() !== ADMIN_DEMO_PIN) {
    return {
      ok: false,
      data: null,
      error: `Invalid Admin PIN. Prototype PIN is ${ADMIN_DEMO_PIN}.`,
    };
  }
  writeAdminUnlocked(true);
  return { ok: true, data: { unlocked: true }, error: null };
}

export async function getAdminSession() {
  return { ok: true, data: { unlocked: readAdminUnlocked() }, error: null };
}

export async function lockAdminSession() {
  writeAdminUnlocked(false);
  return { ok: true, data: { unlocked: false }, error: null };
}
