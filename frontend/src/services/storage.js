import { createSeedData } from '../data/seed';

// SWAP POINT FOR SUPABASE / FIREBASE:
// Replace readDb / writeDb and session helpers in this module with async database/auth calls.
// No UI or state file touches localStorage directly.

const DB_KEY = 'nec_gear_db_v2';
const SESSION_KEY = 'nec_gear_session_v2';
const RESET_OTP_KEY = 'nec_gear_reset_otp_v2';
const ADMIN_SESSION_KEY = 'nec_gear_admin_unlocked_v2';

export function readDb() {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      const seed = createSeedData();
      window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    const seedFallback = !Array.isArray(parsed.roster) ? createSeedData() : null;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      roster: Array.isArray(parsed.roster) ? parsed.roster : seedFallback.roster,
      listings: Array.isArray(parsed.listings) ? parsed.listings : [],
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      wrongOtpFlags: Array.isArray(parsed.wrongOtpFlags) ? parsed.wrongOtpFlags : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
    };
  } catch {
    const seed = createSeedData();
    window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
    return seed;
  }
}

export function writeDb(db) {
  window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  return db;
}

export function resetDbToSeed(clearSessions = false) {
  const seed = createSeedData();
  window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
  window.localStorage.removeItem(RESET_OTP_KEY);
  if (clearSessions) {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  }
  return seed;
}

export function readSessionUserId() {
  return window.localStorage.getItem(SESSION_KEY) || null;
}

export function writeSessionUserId(userId) {
  if (!userId) {
    window.localStorage.removeItem(SESSION_KEY);
  } else {
    window.localStorage.setItem(SESSION_KEY, userId);
  }
}

export function readResetOtpMap() {
  try {
    const raw = window.localStorage.getItem(RESET_OTP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeResetOtpMap(map) {
  window.localStorage.setItem(RESET_OTP_KEY, JSON.stringify(map));
}

export function readAdminUnlocked() {
  return window.localStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}

export function writeAdminUnlocked(unlocked) {
  if (unlocked) {
    window.localStorage.setItem(ADMIN_SESSION_KEY, 'true');
  } else {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  }
}
