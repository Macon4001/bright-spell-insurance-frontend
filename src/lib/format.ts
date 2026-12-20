const wholePounds = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});
const withPence = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  minimumFractionDigits: 2,
});

/** 6500 → "£65", 2670 → "£26.70", 100000000 → "£1,000,000". */
export function formatMoney(pence: number): string {
  return pence % 100 === 0 ? wholePounds.format(pence / 100) : withPence.format(pence / 100);
}

const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekdayDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2026-12-07" → "7 December 2026". */
export function formatDate(iso: string): string {
  return longDate.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

/** "2026-12-07" → "Monday 7 December 2026". */
export function formatWeekdayDate(iso: string): string {
  return weekdayDate.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)).replace(',', '');
}

/** Adds whole days to an ISO date, in UTC. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A year of cover: 7 Dec 2026 → 6 Dec 2027. */
export function coverEndFor(startIso: string): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}
