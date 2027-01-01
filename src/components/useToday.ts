import { useEffect, useState } from 'react';
import { formatLocalDateYMD, msUntilNextMidnight } from '../utils/date';

/**
 * Today's date (local noon, so time-of-day never matters), kept fresh
 * while the page stays open: it rolls over at midnight and re-checks
 * when the tab becomes visible again. Without this, a tab opened on
 * 31 December keeps showing December's hero total and "This Month"
 * filter on 1 January, and January's expenses look missing.
 */
export function useToday(): Date {
  const [todayStr, setTodayStr] = useState(() => formatLocalDateYMD(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => setTodayStr(formatLocalDateYMD(new Date()));
    const schedule = () => {
      // +1s so we land safely inside the new day, not on its edge.
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextMidnight() + 1000);
    };
    schedule();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return new Date(`${todayStr}T12:00:00`);
}
