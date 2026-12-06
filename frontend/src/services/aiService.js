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
  'emergency',
  'unsafe',
  'need help',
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

export async function classifyReportUrgency({ reason = '', details = '', isNeedHelp = false }) {
  const combined = `${reason} ${details}`.toLowerCase();
  const matchedKeywords = HIGH_URGENCY_KEYWORDS.filter((kw) => combined.includes(kw));
  const urgencyReasons = [];

  if (isNeedHelp) {
    urgencyReasons.push({
      code: 'NEED_HELP_ESCALATION',
      rule: 'Escalated immediately via locked meet-up "Need help" trigger',
      severity: 'High',
    });
  }

  if (matchedKeywords.length > 0) {
    urgencyReasons.push({
      code: 'HIGH_SEVERITY_KEYWORD',
      rule: `Matched safety keywords: ${matchedKeywords.join(', ')}`,
      severity: 'High',
    });
  }

  if (reason.toLowerCase().includes('ragging') || reason.toLowerCase().includes('harassment')) {
    urgencyReasons.push({
      code: 'ANTI_RAGGING_REASON',
      rule: `Submitted under "${reason}" priority category`,
      severity: 'High',
    });
  }

  const urgency = urgencyReasons.length > 0 ? 'High' : 'Medium';

  if (urgency === 'Medium') {
    urgencyReasons.push({
      code: 'STANDARD_CONDUCT',
      rule: 'No coercion, threat, or ragging keywords matched; routed for conduct review',
      severity: 'Medium',
    });
  }

  return {
    ok: true,
    data: {
      urgency,
      matchedKeywords,
      urgencyReasons,
    },
    error: null,
  };
}

export async function askAssistant(actorId, { query = '' } = {}) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Please sign in to use the Campus Gear Advisor.' };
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
          'Queue & OTP Handover rules: Request an item (max 2 active requests at once) to join the FIFO queue. When the senior accepts #1, the item locks ("Fixed") and reveals the campus meet-up spot (A-Block, B-Block, Canteen, or Library). Meet in person, complete the 3-point inspection checklist on both sides, and share the 4-digit OTP only at final handover.',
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
      return `- ${item.title}: ${count} available${freeCount > 0 ? ` (${freeCount} free)` : ''} - ${item.note}`;
    });

    return {
      ok: true,
      data: {
        reply: `1st-Year Essentials Checklist (${actor.gender} Portal):\n${summaryLines.join('\n')}`,
        matchedListings: availableListings.slice(0, 4).map(sanitizeForAssistant),
        suggestedChips,
      },
      error: null,
    };
  }

  // Category & budget extraction
  const priceMatch = lower.match(/(?:under|below|less than|<|<=)\s*(?:rs\.?|inr|₹)?\s*(\d+)/);
  const maxPrice = priceMatch ? Number(priceMatch[1]) : null;

  const categoryKeywords = [
    { category: 'drafter', words: ['drafter', 'drawing', 'scale'] },
    { category: 'lab apron', words: ['apron', 'coat', 'lab', 'goggles'] },
    { category: 'scientific calculator', words: ['calculator', 'casio', 'fx-991', 'fx991'] },
    { category: 'books', words: ['book', 'textbook', 'notes', 'manual', 'mechanics'] },
    { category: 'other', words: ['tube', 'container', 'other', 'kit'] },
  ];

  const matchedCategories = categoryKeywords
    .filter((entry) => entry.words.some((w) => lower.includes(w)))
    .map((entry) => entry.category);

  let results = availableListings.filter((l) => {
    if (matchedCategories.length > 0 && !matchedCategories.includes(l.category)) {
      return false;
    }
    if (maxPrice !== null) {
      const effectivePrice = l.mode === 'Donate' ? 0 : Number(l.price);
      if (effectivePrice > maxPrice) return false;
    }
    if (matchedCategories.length === 0 && maxPrice === null) {
      const hay = `${l.itemName} ${l.description} ${l.category} ${l.sellerBranch}`.toLowerCase();
      return lower.split(/\s+/).some((tok) => tok.length > 2 && hay.includes(tok));
    }
    return true;
  });

  if (results.length > 0) {
    const labelSummary =
      matchedCategories.length > 0
        ? matchedCategories.map(getCategoryLabel).join(', ')
        : 'matching gear';
    return {
      ok: true,
      data: {
        reply: `Found ${results.length} live listing(s) for ${labelSummary}${
          maxPrice !== null ? ` under Rs. ${maxPrice}` : ''
        } in the ${actor.gender} portal:`,
        matchedListings: results.map(sanitizeForAssistant),
        suggestedChips,
      },
      error: null,
    };
  }

  return {
    ok: true,
    data: {
      reply: `No open ${actor.gender} portal listings matched "${cleanQuery}" right now. Try browsing all 7 branches on the Marketplace or checking the Donation Box.`,
      matchedListings: [],
      suggestedChips,
    },
    error: null,
  };
}
