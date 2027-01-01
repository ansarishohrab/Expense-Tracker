/**
 * Comprehensive Date Utilities for Expense Tracker
 * Ensures zero timezone slips across midnight and robust handling of
 * Firestore Timestamps, Indian DD/MM/YYYY, ISO strings, and epoch numbers.
 *
 * Legacy imported (bank-statement) rows may store dates as DD-MM-YY,
 * DD/MM/YY or DD-MMM-YY ("9-08-26", "09-Aug-26"). Those MUST be
 * normalized to YYYY-MM-DD here: every sort, group label, month stat
 * and filter compares the normalized string, so an un-normalized
 * "9-08-26" sorts above "2026-12-28" and renders as "26 Aug 9".
 * Two-digit years are read as 2000-2099 (expense data, not birthdates).
 */

const MONTH_NAMES: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/** 2-digit year -> 2000-2099; 4-digit year unchanged. */
function expandYear(year: number): number {
  return year < 100 ? 2000 + year : year;
}

/**
 * Builds YYYY-MM-DD only for a real calendar date (31 Feb is rejected,
 * never rolled over into March). Returns null when invalid.
 */
function toYMD(year: number, month: number, day: number): string | null {
  const y = expandYear(year);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(y, month - 1, day);
  if (d.getFullYear() !== y || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Normalizes any date value (Timestamp, Date, number, or string) into a clean 'YYYY-MM-DD' string.
 * Uses local calendar values to prevent timezone slips across midnight.
 */
export function parseDateToYMD(rawDate: any): string {
  if (!rawDate) {
    return formatLocalDateYMD(new Date());
  }

  // 1. Firestore Timestamp object (with .toDate() method)
  if (typeof rawDate.toDate === 'function') {
    try {
      const d = rawDate.toDate();
      if (d instanceof Date && !isNaN(d.getTime())) {
        return formatLocalDateYMD(d);
      }
    } catch {}
  }

  // 2. Firestore Timestamp-like plain object with seconds
  if (typeof rawDate === 'object') {
    const sec = rawDate.seconds ?? rawDate._seconds;
    if (typeof sec === 'number' && !isNaN(sec)) {
      const d = new Date(sec * 1000);
      if (!isNaN(d.getTime())) {
        return formatLocalDateYMD(d);
      }
    }
  }

  // 3. JavaScript Date instance
  if (rawDate instanceof Date) {
    if (!isNaN(rawDate.getTime())) {
      return formatLocalDateYMD(rawDate);
    }
    return formatLocalDateYMD(new Date());
  }

  // 4. Epoch Number (seconds or milliseconds)
  if (typeof rawDate === 'number' && !isNaN(rawDate)) {
    // If < 100,000,000,000 (10 digits), it's in seconds
    const ms = rawDate < 100000000000 ? rawDate * 1000 : rawDate;
    const d = new Date(ms);
    if (!isNaN(d.getTime())) {
      return formatLocalDateYMD(d);
    }
    return formatLocalDateYMD(new Date());
  }

  // 5. String parsing
  if (typeof rawDate === 'string') {
    const trimmed = rawDate.trim();
    if (!trimmed) {
      return formatLocalDateYMD(new Date());
    }

    // A trailing time ("09-Aug-26 10:30", "28/12/2026, 2:30 PM") is
    // ignored by every pattern below: they anchor at the start and do
    // not require end-of-string. Never hand these formats to
    // `new Date()` — engines disagree (Safari reads "9-08-26" as
    // year 9), which is exactly how old rows ended up on top.

    // Pattern A: YYYY-MM-DD or YYYY/MM/DD (ISO, optionally with time)
    const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
    if (ymdMatch) {
      const ymd = toYMD(+ymdMatch[1], +ymdMatch[2], +ymdMatch[3]);
      if (ymd) return ymd;
      return trimmed;
    }

    // Pattern B: DD-MMM-YY / DD MMM YYYY etc. (bank statements:
    // "09-Aug-26", "9 Aug 26", "30-Sep-2026", "9 August 2026")
    const dMonY = trimmed.match(/^(\d{1,2})[-\s/.]([A-Za-z]{3,9})\.?[-\s/.](\d{4}|\d{2})(?!\d)/);
    if (dMonY) {
      const month = MONTH_NAMES[dMonY[2].slice(0, 4).toLowerCase()] ??
        MONTH_NAMES[dMonY[2].slice(0, 3).toLowerCase()];
      if (month) {
        const ymd = toYMD(+dMonY[3], month, +dMonY[1]);
        if (ymd) return ymd;
      }
      return trimmed;
    }

    // Pattern C: MMM DD, YYYY ("Aug 9, 2026", "Dec 28 26")
    const monDY = trimmed.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4}|\d{2})(?!\d)/);
    if (monDY) {
      const month = MONTH_NAMES[monDY[1].slice(0, 4).toLowerCase()] ??
        MONTH_NAMES[monDY[1].slice(0, 3).toLowerCase()];
      if (month) {
        const ymd = toYMD(+monDY[3], month, +monDY[2]);
        if (ymd) return ymd;
      }
      return trimmed;
    }

    // Pattern D: Indian day-first DD/MM/YYYY, DD-MM-YY, D-M-YY, DD.MM.YY
    // (e.g. "28/12/2026", "09-08-26", "9-08-26", "30/09/26")
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/);
    if (dmyMatch) {
      const ymd = toYMD(+dmyMatch[3], +dmyMatch[2], +dmyMatch[1]);
      if (ymd) return ymd;
      return trimmed;
    }

    // Pattern E: anything else the engine understands (RFC strings…)
    try {
      const parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) {
        return formatLocalDateYMD(parsed);
      }
    } catch {}

    return trimmed;
  }

  return formatLocalDateYMD(new Date());
}

/**
 * Formats a Date object as 'YYYY-MM-DD' using local calendar date (not UTC)
 */
export function formatLocalDateYMD(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Milliseconds from `now` until the next local midnight. The hero,
 * "This Month" filter and Today/Yesterday labels all read the current
 * date, so a page left open across midnight (e.g. 31 Dec -> 1 Jan)
 * must re-read it then — otherwise it keeps showing December and the
 * new month's expenses never appear until a manual reload.
 */
export function msUntilNextMidnight(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, next.getTime() - now.getTime());
}

/**
 * Extracts year and 0-indexed month from a YMD or parsed date string
 */
export function extractYearMonth(dateStr: string): { year: number; month: number } | null {
  if (!dateStr) return null;
  // Normalize first so a raw legacy value ("9-08-26") can never be
  // read as year 9 / month 8 by month stats or filters.
  const parts = parseDateToYMD(dateStr).split('-');
  if (parts.length >= 2) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    if (!isNaN(year) && !isNaN(month) && month >= 0 && month <= 11) {
      return { year, month };
    }
  }
  return null;
}

/**
 * Check if a date string belongs to the given year and month (0-indexed month)
 */
export function isDateInYearMonth(dateStr: string, targetYear: number, targetMonth: number): boolean {
  const ym = extractYearMonth(dateStr);
  if (!ym) return false;
  return ym.year === targetYear && ym.month === targetMonth;
}

/**
 * Extract millisecond timestamp from any raw timestamp (Timestamp object, Date, number, ISO string)
 */
export function getTimestampMs(rawDate: any): number | null {
  if (!rawDate) return null;
  if (typeof rawDate.toMillis === 'function') return rawDate.toMillis();
  if (typeof rawDate.toDate === 'function') {
    try {
      const d = rawDate.toDate();
      return d instanceof Date && !isNaN(d.getTime()) ? d.getTime() : null;
    } catch {
      return null;
    }
  }
  if (typeof rawDate === 'object') {
    const sec = rawDate.seconds ?? rawDate._seconds;
    if (sec !== undefined && sec !== null) {
      const s = Number(sec);
      const ns = Number(rawDate.nanoseconds ?? rawDate._nanoseconds ?? 0);
      return Math.floor(s * 1000 + ns / 1000000);
    }
  }
  if (rawDate instanceof Date) return isNaN(rawDate.getTime()) ? null : rawDate.getTime();
  if (typeof rawDate === 'number') {
    return rawDate < 100000000000 ? rawDate * 1000 : rawDate;
  }
  if (typeof rawDate === 'string') {
    const d = new Date(rawDate);
    return isNaN(d.getTime()) ? null : d.getTime();
  }
  return null;
}

/**
 * Formats time from raw timestamp/Date e.g. "02:30 PM"
 */
export function formatTime(rawDate: any): string | null {
  const ms = getTimestampMs(rawDate);
  if (!ms) return null;
  try {
    const d = new Date(ms);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return null;
  }
}

/**
 * Formats YYYY-MM-DD into readable Indian display format e.g. "09 Sep 2024"
 */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  // Normalize first: "9-08-26" must label "09 Aug 2026", not "26 Aug 9".
  const parts = parseDateToYMD(dateStr).split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(year) && month >= 0 && month <= 11 && !isNaN(day)) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${String(day).padStart(2, '0')} ${months[month]} ${year}`;
    }
  }
  return dateStr;
}
