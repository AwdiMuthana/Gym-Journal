// Calendar-day helpers on YYYY-MM-DD strings. No time zone math beyond
// working out "today" in a given zone.

export const TZ_COOKIE = 'tz'

export function isDay(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
}

// Today in the given IANA zone (falls back to UTC if the zone is bad).
export function todayIn(timeZone: string | undefined): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'UTC' }).format(new Date())
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date())
  }
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

export function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number)
  return `${m}/${d}`
}
