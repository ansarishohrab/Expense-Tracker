/**
 * Comprehensive Date Utilities for Expense Tracker
 * Ensures zero timezone slips across midnight and robust handling of
 * Firestore Timestamps, Indian DD/MM/YYYY, ISO strings, and epoch numbers.
 */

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

    // Pattern A: Starts with YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (ymdMatch) {
      const year = ymdMatch[1];
      const month = ymdMatch[2].padStart(2, '0');
      const day = ymdMatch[3].padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    // Pattern B: Indian standard DD/MM/YYYY or DD-MM-YYYY (e.g., 09/09/2024, 25-08-2024)
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }

    // Pattern C: Standard ISO date string with time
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
 * Extracts year and 0-indexed month from a YMD or parsed date string
 */
export function extractYearMonth(dateStr: string): { year: number; month: number } | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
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
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${String(day).padStart(2, '0')} ${months[month]} ${year}`;
    }
  }
  return dateStr;
}
