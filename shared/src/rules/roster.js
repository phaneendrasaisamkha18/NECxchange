/**
 * @file Pure NEC student roster CSV parser and validator.
 * @description Supports UTF-8 BOM, CRLF/LF line endings, RFC-4180 quoted commas, and row/byte ceilings.
 * @module @necxchange/shared/rules/roster
 */

import {
  ACADEMIC_YEARS,
  BRANCHES,
  GENDERS,
  MAX_CSV_BYTES,
  MAX_ROSTER_ROWS,
  REG_ID_PATTERN,
} from '../constants.js';
import { normalizeRegId } from '../format.js';

const MIN_ROSTER_COLS = 4;
const YEAR_ALIASES = new Map([
  ['1', '1st'],
  ['1st', '1st'],
  ['1st year', '1st'],
  ['2', '2nd'],
  ['2nd', '2nd'],
  ['2nd year', '2nd'],
  ['3', '3rd'],
  ['3rd', '3rd'],
  ['3rd year', '3rd'],
  ['4', '4th'],
  ['4th', '4th'],
  ['4th year', '4th'],
]);

function handleQuoteChar(line, idx, state) {
  if (state.inQuotes && line.charAt(idx + 1) === '"') {
    state.current += '"';
    return idx + 1;
  }
  state.inQuotes = !state.inQuotes;
  return idx;
}

/**
 * Parse a single CSV line handling double-quoted fields and escaped quotes (`""`).
 *
 * @param {string} line - Single CSV line without trailing newline.
 * @returns {string[]} Trimmed cell values.
 */
export function parseCsvLine(line) {
  const cells = [];
  const state = { current: '', inQuotes: false };

  for (let i = 0; i < line.length; i += 1) {
    const ch = line.charAt(i);
    if (ch === '"') {
      i = handleQuoteChar(line, i, state);
    } else if (ch === ',' && !state.inQuotes) {
      cells.push(state.current.trim());
      state.current = '';
    } else {
      state.current += ch;
    }
  }
  cells.push(state.current.trim());
  return cells;
}

const GENDER_ALIASES = new Map([
  ['male', 'Male'],
  ['m', 'Male'],
  ['female', 'Female'],
  ['f', 'Female'],
]);

function normalizeGender(value) {
  const clean = String(value || '')
    .trim()
    .toLowerCase();
  return GENDER_ALIASES.get(clean) || GENDERS.find((item) => item.toLowerCase() === clean) || null;
}

function normalizeBranch(value) {
  const clean = String(value || '')
    .trim()
    .toLowerCase();
  if (clean === 'mech' || clean === 'mechanical') {
    return 'Mechanical';
  }
  return BRANCHES.find((item) => item.toLowerCase() === clean) || null;
}

function normalizeYear(value) {
  const clean = String(value || '')
    .trim()
    .toLowerCase();
  return (
    YEAR_ALIASES.get(clean) || ACADEMIC_YEARS.find((item) => item.toLowerCase() === clean) || null
  );
}

function isHeaderRow(cells) {
  const first = (cells[0] || '').toLowerCase();
  const second = (cells[1] || '').toLowerCase();
  return first.includes('reg') || second.includes('gender');
}

function parseSingleRosterRow(cells, rowNum) {
  if (cells.length < MIN_ROSTER_COLS) {
    return {
      entry: null,
      error: `Row ${rowNum}: expected 4 columns (Reg'd ID, gender, year, branch).`,
    };
  }
  const regId = normalizeRegId(cells[0]);
  const gender = normalizeGender(cells[1]);
  const year = normalizeYear(cells[2]);
  const branch = normalizeBranch(cells[3]);

  if (!REG_ID_PATTERN.test(regId)) {
    return { entry: null, error: `Row ${rowNum}: invalid Reg'd ID "${cells[0]}".` };
  }
  if (!gender || !year || !branch) {
    return { entry: null, error: `Row ${rowNum} (${regId}): invalid gender, year, or branch.` };
  }
  return { entry: { regId, gender, year, branch }, error: null };
}

function collectRosterRows(lines) {
  const deduped = new Map();
  const errors = [];

  lines.forEach((line, index) => {
    const cells = parseCsvLine(line);
    if (index === 0 && isHeaderRow(cells)) {
      return;
    }
    const { entry, error } = parseSingleRosterRow(cells, index + 1);
    if (error) {
      errors.push(error);
      return;
    }
    deduped.set(entry.regId, entry);
  });

  return { entries: Array.from(deduped.values()), errors };
}

function splitAndValidateCsvLines(csvText) {
  const raw = String(csvText || '').replace(/^\uFEFF/, '');
  if (raw.length > MAX_CSV_BYTES) {
    return { lines: [], error: 'CSV file exceeds the 1 MB size limit.' };
  }
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { lines: [], error: 'CSV content is empty.' };
  }
  if (lines.length > MAX_ROSTER_ROWS + 1) {
    return { lines: [], error: `CSV exceeds ${MAX_ROSTER_ROWS} rows.` };
  }
  return { lines, error: null };
}

/**
 * Parse and validate an uploaded faculty roster CSV payload.
 *
 * @param {string} csvText - Raw UTF-8 CSV content (with or without BOM).
 * @returns {{ ok: boolean, entries: Array<object>, errors: string[], error: string|null }} Validation summary.
 */
export function parseRosterCsvText(csvText) {
  const bounded = splitAndValidateCsvLines(csvText);
  if (bounded.error) {
    return { ok: false, entries: [], errors: [], error: bounded.error };
  }
  const { entries, errors } = collectRosterRows(bounded.lines);
  if (entries.length === 0) {
    return {
      ok: false,
      entries: [],
      errors,
      error: errors[0] || 'No valid roster entries found in CSV.',
    };
  }
  return { ok: true, entries, errors, error: null };
}
