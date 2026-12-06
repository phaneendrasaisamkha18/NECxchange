export const ACADEMIC_YEARS = ['1st', '2nd', '3rd', '4th'];

export const BRANCHES = ['CSE', 'ECE', 'EEE', 'AI', 'AIML', 'Civil', 'Mechanical'];

export const GENDERS = ['Male', 'Female'];

export const CATEGORIES = [
  { id: 'drafter', label: 'Drafter' },
  { id: 'lab apron', label: 'Lab Apron' },
  { id: 'scientific calculator', label: 'Scientific Calculator' },
  { id: 'books', label: 'Books' },
  { id: 'other', label: 'Other' },
];

export const USAGE_OPTIONS = ['1 Year', '2 Years', '3 Years'];

export const MEETUP_SPOTS = ['A-Block', 'B-Block', 'Canteen', 'Library'];

export const MEETUP_TIMES = [
  '09:30 AM - 09:45 AM',
  '12:45 PM - 01:15 PM',
  '03:15 PM - 03:30 PM',
  '04:30 PM - 05:00 PM',
];

export const BLOCKS = ['A-Block', 'B-Block', 'C-Block', 'D-Block'];

export const CATEGORY_ESTIMATED_SAVINGS = {
  drafter: 550,
  'lab apron': 350,
  'scientific calculator': 900,
  books: 400,
  other: 300,
};

export const REPORT_REASONS = [
  'Harassment or ragging behaviour',
  'No-show without notice',
  'Misrepresented item condition',
  'Asked for unfair extra payment',
  'Safety or privacy concern',
  'Other',
];

export const INSPECTION_CHECKS = [
  { id: 'matchesPhoto', label: 'Matches photo' },
  { id: 'working', label: 'Working' },
  { id: 'noDamage', label: 'No damage' },
];

export const ADMIN_DEMO_PIN = '2026';

export const MAX_ACTIVE_REQUESTS = 2;
export const OTP_EXPIRY_MS = 10 * 60 * 1000;
export const MAX_OTP_ATTEMPTS = 3;
export const REQUEST_BLOCK_DAYS = 7;
export const SUSPENSION_MONTHS = 2;
export const LOCK_TIMEOUT_HOURS = 48;
export const LOCK_TIMEOUT_MS = LOCK_TIMEOUT_HOURS * 60 * 60 * 1000;
export const MAX_IMAGE_BYTES = 300 * 1024;
