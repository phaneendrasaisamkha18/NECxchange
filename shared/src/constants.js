/**
 * @file Campus domain constants, governance limits, and category metadata shared across frontend and backend.
 * @description Single source of truth for academic branches, portals, timing bounds, limits, and impact baselines.
 * @module @necxchange/shared/constants
 */

export const ACADEMIC_YEARS = Object.freeze(['1st', '2nd', '3rd', '4th']);

export const BRANCHES = Object.freeze(['CSE', 'ECE', 'EEE', 'Mechanical', 'Civil', 'AI', 'AIML']);

export const GENDERS = Object.freeze(['Male', 'Female']);

export const LISTING_MODES = Object.freeze(['Sell', 'Donate']);

export const LISTING_STATUSES = Object.freeze([
  'Available',
  'Fixed/Locked',
  'Sold',
  'Donated',
  'Removed',
]);

export const REQUEST_STATUSES = Object.freeze([
  'pending',
  'locked',
  'completed',
  'cancelled',
  'rejected',
  'expired',
]);

export const REPORT_STATUSES = Object.freeze(['Open', 'Resolved']);

export const REPORT_URGENCY_LEVELS = Object.freeze(['High', 'Medium']);

export const CATEGORIES = Object.freeze([
  { id: 'drafter', label: 'Drafter' },
  { id: 'lab apron', label: 'Lab Apron' },
  { id: 'scientific calculator', label: 'Scientific Calculator' },
  { id: 'books', label: 'Books' },
  { id: 'other', label: 'Other' },
]);

export const CATEGORY_IDS = Object.freeze(CATEGORIES.map((item) => item.id));

export const CATEGORY_LABEL_MAP = new Map(CATEGORIES.map((item) => [item.id, item.label]));

export const CATEGORY_ESTIMATED_SAVINGS = new Map([
  ['drafter', 550],
  ['lab apron', 350],
  ['scientific calculator', 900],
  ['books', 400],
  ['other', 300],
]);

export const DEFAULT_ESTIMATED_SAVING = 300;

export const CATEGORY_KEYWORD_GROUPS = Object.freeze([
  {
    id: 'drafter',
    keywords: ['drafter', 'mini-drafter', 'mini drafter', 't-square', 'drawing board'],
  },
  {
    id: 'lab apron',
    keywords: ['apron', 'lab coat', 'labcoat', 'coat', 'overcoat', 'workshop coat'],
  },
  {
    id: 'scientific calculator',
    keywords: ['calculator', 'casio', 'fx-991', 'fx991', 'fx-82', 'scientific'],
  },
  {
    id: 'books',
    keywords: [
      'book',
      'books',
      'textbook',
      'reference',
      'manual',
      'notes',
      'guide',
      'm1',
      'm2',
      'c++',
      'dsa',
    ],
  },
]);

export const USAGE_OPTIONS = Object.freeze(['1 Year', '2 Years', '3 Years']);

export const MEETUP_SPOTS = Object.freeze(['A-Block', 'B-Block', 'Canteen', 'Library']);

export const MEETUP_TIMES = Object.freeze([
  '09:30 AM - 09:45 AM',
  '12:45 PM - 01:15 PM',
  '03:15 PM - 03:30 PM',
  '04:30 PM - 05:00 PM',
]);

export const BLOCKS = Object.freeze(['A-Block', 'B-Block', 'C-Block', 'D-Block']);

export const REPORT_REASONS = Object.freeze([
  'Harassment or ragging behaviour',
  'No-show without notice',
  'Misrepresented item condition',
  'Asked for unfair extra payment',
  'Safety or privacy concern',
  'Other',
]);

export const INSPECTION_CHECKS = Object.freeze([
  { id: 'matchesPhoto', label: 'Matches the listing' },
  { id: 'working', label: 'Parts and accessories complete' },
  { id: 'noDamage', label: 'Physical condition acceptable' },
]);

export const HIGH_URGENCY_KEYWORDS = Object.freeze([
  'ragging',
  'threat',
  'threaten',
  'forced',
  'force',
  'hit',
  'slap',
  'beat',
  'abuse',
  'abusive',
  'harass',
  'harassment',
  'extort',
  'blackmail',
  'bully',
  'bullying',
  'weapon',
  'violence',
  'intimidation',
  'intimidate',
  'emergency',
  'unsafe',
  'need help',
]);

export const MEDIUM_URGENCY_KEYWORDS = Object.freeze([
  'no-show',
  'no show',
  'damaged',
  'broken',
  'missing',
  'late',
  'wrong item',
  'mismatch',
]);

export const MAX_ACTIVE_REQUESTS = 2;
export const OTP_EXPIRY_MS = 600000;
export const OTP_LENGTH = 4;
export const OTP_MIN_CODE = 1000;
export const OTP_MODULO = 9000;
export const MAX_OTP_ATTEMPTS = 3;
export const REQUEST_BLOCK_DAYS = 7;
export const SUSPENSION_MONTHS = 2;
export const LOCK_TIMEOUT_HOURS = 48;

export const MS_PER_SECOND = 1000;
export const SECONDS_PER_MINUTE = 60;
export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const MS_PER_MINUTE = MS_PER_SECOND * SECONDS_PER_MINUTE;
export const MS_PER_HOUR = MS_PER_MINUTE * MINUTES_PER_HOUR;
export const MS_PER_DAY = MS_PER_HOUR * HOURS_PER_DAY;
export const LOCK_TIMEOUT_MS = LOCK_TIMEOUT_HOURS * MS_PER_HOUR;

export const MIN_NAME_LEN = 2;
export const MAX_NAME_LEN = 80;
export const MIN_ITEM_NAME_LEN = 3;
export const MAX_ITEM_NAME_LEN = 80;
export const MAX_DESCRIPTION_LEN = 500;
export const MAX_PRICE = 25000;
export const MAX_ORIGINAL_PRICE = 50000;
export const MIN_PASSKEY_LEN = 4;
export const MAX_PASSKEY_LEN = 64;
export const MIN_REPORT_DETAILS_LEN = 10;
export const MAX_REPORT_DETAILS_LEN = 1000;
export const MIN_FACULTY_NOTE_LEN = 1;
export const MAX_FACULTY_NOTE_LEN = 500;
export const MIN_QUERY_LEN = 1;
export const MAX_QUERY_LEN = 240;
export const PHONE_LENGTH = 10;
export const REG_ID_MIN_LEN = 6;
export const REG_ID_MAX_LEN = 20;
export const HALL_TICKET_MIN_LEN = 6;
export const HALL_TICKET_MAX_LEN = 20;
export const CLASS_NO_MIN_LEN = 1;
export const CLASS_NO_MAX_LEN = 12;
export const SECTION_MIN_LEN = 1;
export const SECTION_MAX_LEN = 6;
export const RESET_OTP_EXPIRY_MINUTES = 10;

export const MAX_IMAGE_BYTES = 307200;
export const MAX_IMAGE_DATA_URL_LEN = 460000;
export const MAX_CSV_BYTES = 1048576;
export const MAX_ROSTER_ROWS = 5000;
export const ADVISOR_RECOMMENDATION_LIMIT = 4;
export const SHORTAGE_HIGH_DEMAND_THRESHOLD = 2;

export const REG_ID_PATTERN = /^[0-9A-Z]{6,20}$/;

export { SEED_OFFSETS, SEED_ROSTER_ROWS } from './seed/seedConstants.js';
export const PHONE_PATTERN = /^[6-9]\d{9}$/;
export const OTP_PATTERN = /^\d{4}$/;
export const HALL_TICKET_PATTERN = /^[0-9A-Z]{6,20}$/;
export const CSV_FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;
export const ENTITY_ID_PATTERN = /^[A-Za-z0-9_-]{2,80}$/;
export const MASK_VISIBLE_TAIL_CHARS = 4;
export const CONTACT_PHONE_LEAK_PATTERN = /\b[6-9]\d{9}\b/;
export const CONTACT_EMAIL_LEAK_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
export const CONTACT_URL_LEAK_PATTERN = /\bhttps?:\/\/\S+/i;
