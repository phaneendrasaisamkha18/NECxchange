import { readDb } from './storage';
import { getCategoryLabel } from '../lib/format';

// API-READY AI SERVICE STUB
// Swap the rule-based bodies of classifyReportUrgency and askAssistant with fetch() calls
// to a live LLM endpoint (e.g., Gemini API via backend proxy) without changing any UI component.

const HIGH_URGENCY_KEYWORDS = [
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
];

const FIRST_YEAR_ESSENTIALS = [
  {
    category: 'drafter',
    title: 'Mini Drafter & Drawing Kit',
    note: 'Required for 1st-year Engineering Drawing across branches.',
  },
  {
    category: 'lab apron',
    title: 'Lab Apron / Workshop Coat',
    note: 'Required for Chemistry, Physics, and Mechanical Workshop labs.',
  },
  {
    category: 'scientific calculator',
    title: 'Scientific Calculator (fx-991EX / fx-991MS)',
    note: 'Allowed in NEC university theory and lab examinations.',
  },
  {
    category: 'books',
    title: '1st-Year Reference Textbooks',
    note: 'Engineering Maths, C Programming, and Drawing guides.',
  },
];

export async function classifyReportUrgency({ reason = '', details = '' }) {
  const combined = `${reason} ${details}`.toLowerCase();
  const matchedKeywords = HIGH_URGENCY_KEYWORDS.filter((kw) => combined.includes(kw));
  const urgency = matchedKeywords.length > 0 ? 'High' : 'Medium';

  return {
    ok: true,
    data: {
      urgency,
      matchedKeywords,
    },
    error: null,
  };
}

export async function askAssistant(actorId, { query = '' } = {}) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Please sign in to use the AI Campus Assistant.' };
  }

  const cleanQuery = String(query || '').trim();
  const lower = cleanQuery.toLowerCase();

  const genderListings = db.listings.filter(
    (l) =>
      l.sellerGender === actor.gender && (l.status === 'Available' || l.status === 'Fixed/Locked')
  );

  const availableListings = genderListings.filter((l) => l.status === 'Available');

  const sanitizeForAssistant = (l) => ({
    id: l.id,
    itemName: l.itemName,
    category: l.category,
    price: l.price,
    originalPrice: l.originalPrice,
    mode: l.mode,
    usage: l.usage,
    status: l.status,
    sellerName: l.sellerName,
    sellerYear: l.sellerYear,
    sellerBranch: l.sellerBranch,
    photoDataUrl: l.photoDataUrl,
  });

  const suggestedChips = [
    'What gear do 1st years need?',
    'Find available drafters',
    'Any free items in Donation Box?',
    'Lab aprons under Rs. 200',
    'Scientific calculators available',
    'How does OTP handover work?',
  ];

  if (!cleanQuery) {
    return {
      ok: true,
      data: {
        reply: `Hello ${actor.fullName}. I can check live ${actor.gender} portal listings across all 7 NEC branches for 1st-year essentials like mini drafters, lab aprons, scientific calculators, and books.`,
        matchedListings: availableListings.slice(0, 3).map(sanitizeForAssistant),
        suggestedChips,
      },
      error: null,
    };
  }

  // Handover / safety guidance query
  if (
    lower.includes('otp') ||
    lower.includes('handover') ||
    lower.includes('safe') ||
    lower.includes('queue')
  ) {
    return {
      ok: true,
      data: {
        reply:
          'Queue & OTP Handover rules: Request an item (max 2 active requests at once) to join the FIFO queue. When the senior accepts #1, the item locks ("Fixed") and reveals the campus meet-up spot (A-Block, B-Block, Canteen, or Library). Meet in person, inspect the gear, and share the 4-digit OTP shown on your banner only when completing payment or free pickup.',
        matchedListings: [],
        suggestedChips,
      },
      error: null,
    };
  }

  // Donation Box query
  if (lower.includes('free') || lower.includes('donat') || lower.includes('zero')) {
    const donations = availableListings.filter((l) => l.mode === 'Donate');
    return {
      ok: true,
      data: {
        reply:
          donations.length > 0
            ? `Found ${donations.length} free item(s) currently available in the ${actor.gender} Donation Box across NEC branches:`
            : `There are no unclaimed items in the ${actor.gender} Donation Box right now. You can also check low-cost listings or ask about a specific item.`,
        matchedListings: donations.map(sanitizeForAssistant),
        suggestedChips,
      },
      error: null,
    };
  }

  // Checklist / 1st-year gear overview
  if (
    lower.includes('1st year') ||
    lower.includes('first year') ||
    lower.includes('need') ||
    lower.includes('essential') ||
    lower.includes('checklist')
  ) {
    const summaryLines = FIRST_YEAR_ESSENTIALS.map((item) => {
      const count = availableListings.filter((l) => l.category === item.category).length;
      const freeCount = availableListings.filter(
        (l) => l.category === item.category && l.mode === 'Donate'
      ).length;
      return `- ${item.title}: ${count} available (${freeCount} free). ${item.note}`;
    });

    return {
      ok: true,
      data: {
        reply: `1st-Year Gear Check (${actor.gender} Portal, all 7 branches):\n${summaryLines.join('\n')}`,
        matchedListings: availableListings.slice(0, 4).map(sanitizeForAssistant),
        suggestedChips,
      },
      error: null,
    };
  }

  // Price cap detection e.g. "under 200" or "below 300"
  const priceMatch = lower.match(/(?:under|below|less than|<=?)\s*(?:rs\.?|inr)?\s*(\d+)/);
  const maxPrice = priceMatch ? Number(priceMatch[1]) : null;

  // Category detection
  let targetCategory = null;
  if (lower.includes('drafter')) targetCategory = 'drafter';
  else if (lower.includes('apron') || lower.includes('coat')) targetCategory = 'lab apron';
  else if (lower.includes('calc')) targetCategory = 'scientific calculator';
  else if (lower.includes('book') || lower.includes('textbook')) targetCategory = 'books';

  let matches = availableListings.filter((l) => {
    const catOk = targetCategory ? l.category === targetCategory : true;
    const priceOk = maxPrice !== null ? l.price <= maxPrice : true;
    if (targetCategory || maxPrice !== null) {
      return catOk && priceOk;
    }
    const text = `${l.itemName} ${l.description} ${l.category} ${l.sellerBranch}`.toLowerCase();
    return lower
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .some((word) => text.includes(word));
  });

  if (matches.length === 0 && targetCategory) {
    const lockedCount = genderListings.filter(
      (l) => l.category === targetCategory && l.status === 'Fixed/Locked'
    ).length;
    const label = getCategoryLabel(targetCategory);
    return {
      ok: true,
      data: {
        reply:
          lockedCount > 0
            ? `No ${label.toLowerCase()} listings are currently open in the ${actor.gender} portal (${lockedCount} currently Fixed/Locked in handover). Check back shortly or browse other categories.`
            : `No available ${label.toLowerCase()} listings match your criteria right now in the ${actor.gender} portal.`,
        matchedListings: [],
        suggestedChips,
      },
      error: null,
    };
  }

  if (matches.length === 0) {
    return {
      ok: true,
      data: {
        reply: `I could not find an exact match for "${cleanQuery}" in the ${actor.gender} portal. Here are the currently available items across branches:`,
        matchedListings: availableListings.slice(0, 3).map(sanitizeForAssistant),
        suggestedChips,
      },
      error: null,
    };
  }

  return {
    ok: true,
    data: {
      reply: `Found ${matches.length} available listing(s) in the ${actor.gender} portal matching your request:`,
      matchedListings: matches.map(sanitizeForAssistant),
      suggestedChips,
    },
    error: null,
  };
}
