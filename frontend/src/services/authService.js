import { ACADEMIC_YEARS, ADMIN_DEMO_PIN, BRANCHES, GENDERS } from '../lib/constants';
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
  const { passkeyHash: _passkeyHash, ...safe } = user;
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

function normalizeYearToken(raw) {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (s === '1' || s === '1st' || s === '1st year') return '1st';
  if (s === '2' || s === '2nd' || s === '2nd year') return '2nd';
  if (s === '3' || s === '3rd' || s === '3rd year') return '3rd';
  if (s === '4' || s === '4th' || s === '4th year') return '4th';
  return ACADEMIC_YEARS.find((y) => y.toLowerCase() === s) || '';
}

function normalizeGenderToken(raw) {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (s === 'm' || s === 'male') return 'Male';
  if (s === 'f' || s === 'female') return 'Female';
  return GENDERS.find((g) => g.toLowerCase() === s) || '';
}

function normalizeBranchToken(raw) {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (s === 'mech') return 'Mechanical';
  return BRANCHES.find((b) => b.toLowerCase() === s) || '';
}

export async function lookupRosterByRegId(regId) {
  const clean = normalizeRegId(regId);
  if (!clean) {
    return { ok: true, data: { entry: null }, error: null };
  }
  const db = readDb();
  const entry = (db.roster || []).find((r) => r.regId === clean) || null;
  return {
    ok: true,
    data: { entry: entry ? { ...entry } : null },
    error: null,
  };
}

export async function getRoster({ adminVerified } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const db = readDb();
  const registeredByRegId = new Map(db.users.map((u) => [u.regId, u]));
  const roster = (db.roster || []).map((entry) => {
    const account = registeredByRegId.get(entry.regId);
    return {
      ...entry,
      registered: Boolean(account),
      studentName: account?.fullName || null,
    };
  });
  return { ok: true, data: { roster }, error: null };
}

export async function uploadRosterCsv({ adminVerified, csvText } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { ok: false, data: null, error: 'CSV content is empty.' };
  }

  const db = readDb();
  if (!Array.isArray(db.roster)) {
    db.roster = [];
  }

  let addedCount = 0;
  let updatedCount = 0;
  const rejectedRows = [];

  lines.forEach((rawLine, index) => {
    const cols = rawLine.split(',').map((cell) => cell.trim().replace(/^["']|["']$/g, ''));

    // Skip optional header row
    if (
      index === 0 &&
      cols[0] &&
      /reg/i.test(cols[0]) &&
      cols.some((c) => /gender|year|branch/i.test(c))
    ) {
      return;
    }

    if (cols.length < 4) {
      rejectedRows.push({
        row: index + 1,
        reason: 'Expected 4 columns: RegId, Gender, Year, Branch',
      });
      return;
    }

    const regId = normalizeRegId(cols[0]);
    const gender = normalizeGenderToken(cols[1]);
    const year = normalizeYearToken(cols[2]);
    const branch = normalizeBranchToken(cols[3]);

    if (validateRegId(regId)) {
      rejectedRows.push({
        row: index + 1,
        reason: `Invalid Reg'd ID "${cols[0]}" (must be 12 chars)`,
      });
      return;
    }
    if (!gender) {
      rejectedRows.push({ row: index + 1, reason: `Invalid gender "${cols[1]}" (Male/Female)` });
      return;
    }
    if (!year) {
      rejectedRows.push({ row: index + 1, reason: `Invalid year "${cols[2]}" (1st-4th)` });
      return;
    }
    if (!branch) {
      rejectedRows.push({ row: index + 1, reason: `Invalid branch "${cols[3]}"` });
      return;
    }

    const existing = db.roster.find((r) => r.regId === regId);
    if (existing) {
      existing.gender = gender;
      existing.year = year;
      existing.branch = branch;
      updatedCount += 1;
    } else {
      db.roster.push({ regId, gender, year, branch });
      addedCount += 1;
    }
  });

  if (addedCount === 0 && updatedCount === 0) {
    return {
      ok: false,
      data: { rejectedRows },
      error: rejectedRows[0]?.reason || 'No valid roster rows found in CSV.',
    };
  }

  db.auditEvents.unshift({
    id: generateId('aud'),
    eventType: 'ROSTER_UPLOADED',
    listingId: null,
    listingTitle: 'NEC Student Roster',
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: `${addedCount + updatedCount} RECORDS`,
    note: `Faculty uploaded roster CSV: ${addedCount} added, ${updatedCount} updated${
      rejectedRows.length > 0 ? `, ${rejectedRows.length} rejected` : ''
    }.`,
    createdAt: new Date().toISOString(),
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      addedCount,
      updatedCount,
      rejectedRows,
      totalCount: db.roster.length,
    },
    error: null,
  };
}

export async function signUp(payload) {
  const cleanRegId = normalizeRegId(payload.regId);
  const db = readDb();
  const rosterEntry = (db.roster || []).find((r) => r.regId === cleanRegId) || null;

  const clean = {
    ...payload,
    regId: cleanRegId,
    phone: normalizePhone(payload.phone),
    hallTicketNo: normalizeHallTicket(payload.hallTicketNo),
    fullName: String(payload.fullName || '').trim(),
    gender: rosterEntry ? rosterEntry.gender : payload.gender,
    year: rosterEntry ? rosterEntry.year : payload.year,
    branch: rosterEntry ? rosterEntry.branch : payload.branch,
    block: String(payload.block || '').trim(),
    classNo: String(payload.classNo || '').trim(),
    section: String(payload.section || '')
      .trim()
      .toUpperCase(),
  };

  if (!rosterEntry) {
    return {
      ok: false,
      data: {
        errors: {
          regId: 'Registration ID is not on the NEC Student Roster. Contact Faculty Admin.',
        },
      },
      error:
        'Registration ID is not on the NEC Student Roster. Only pre-verified college roster IDs can sign up.',
    };
  }

  const errors = validateSignUpForm(clean);
  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0];
    return { ok: false, data: { errors }, error: firstMsg };
  }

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
    gender: rosterEntry.gender,
    year: rosterEntry.year,
    branch: rosterEntry.branch,
    block: clean.block,
    classNo: clean.classNo,
    section: clean.section,
    hallTicketNo: clean.hallTicketNo,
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
    return { ok: false, data: null, error: 'No account found for that Registration ID.' };
  }

  if (reconcileSuspension(db, user)) {
    return {
      ok: false,
      data: { suspendedUntil: user.suspendedUntil },
      error: `Account suspended until ${formatDate(user.suspendedUntil)}. Access is blocked by NEC Anti-Ragging Admin.`,
    };
  }

  const incomingHash = await sha256(passkey);
  if (incomingHash !== user.passkeyHash) {
    return { ok: false, data: null, error: 'Incorrect passkey.' };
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
      error: `Account suspended until ${formatDate(user.suspendedUntil)}.`,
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
      error: 'No matching account found for that Registration ID and phone number.',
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
  const map = readResetOtpMap();
  const entry = map[cleanRegId];
  if (!entry) {
    return { ok: false, data: null, error: 'Request an OTP first.' };
  }
  if (new Date(entry.expiresAt).getTime() <= Date.now()) {
    return { ok: false, data: null, error: 'Reset OTP expired. Request a new one.' };
  }
  if (String(otp || '').trim() !== entry.otp) {
    return { ok: false, data: null, error: 'Incorrect 4-digit reset OTP.' };
  }
  entry.verified = true;
  writeResetOtpMap(map);
  return { ok: true, data: { verified: true }, error: null };
}

export async function resetPasskey({ regId, otp, newPasskey }) {
  const cleanRegId = normalizeRegId(regId);
  const passErr = validatePasskey(newPasskey);
  if (passErr) return { ok: false, data: null, error: passErr };

  const map = readResetOtpMap();
  const entry = map[cleanRegId];
  if (!entry || (!entry.verified && String(otp || '').trim() !== entry.otp)) {
    return { ok: false, data: null, error: 'Verify the 4-digit OTP before setting a new passkey.' };
  }
  if (new Date(entry.expiresAt).getTime() <= Date.now()) {
    return { ok: false, data: null, error: 'Reset OTP expired. Request a new one.' };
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
  const updatedUsers = db.users.map((u) => {
    reconcileSuspension(db, u);
    return sanitizeUser(u);
  });
  return { ok: true, data: { users: updatedUsers }, error: null };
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
      error: `Account suspended until ${formatDate(user.suspendedUntil)}.`,
    };
  }
  writeSessionUserId(user.id);
  return { ok: true, data: { user: sanitizeUser(user) }, error: null };
}

export async function verifyAdminPin({ pin }) {
  if (String(pin || '').trim() !== ADMIN_DEMO_PIN) {
    return { ok: false, data: null, error: 'Invalid Faculty Admin PIN.' };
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
