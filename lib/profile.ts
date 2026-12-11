import type { ActivityLevel, BodyWeight, Experience, Goal, Sex } from './types'

export const SEX_OPTIONS: { id: Sex; label: string }[] = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
]

export const GOAL_OPTIONS: { id: Goal; label: string }[] = [
  { id: 'lose', label: 'Lose' },
  { id: 'maintain', label: 'Maintain' },
  { id: 'gain', label: 'Gain' },
]

export const EXPERIENCE_OPTIONS: { id: Experience; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
]

export const ACTIVITY_LEVELS: { id: ActivityLevel; label: string; factor: number }[] = [
  { id: 'sedentary', label: 'Desk job, little walking', factor: 1.2 },
  { id: 'light', label: 'Lift 1–3 days/week', factor: 1.375 },
  { id: 'moderate', label: 'Lift 3–5 days/week', factor: 1.55 },
  { id: 'very', label: 'Lift 6–7 days/week or an active job', factor: 1.725 },
  { id: 'extra', label: 'Hard training + physical job', factor: 1.9 },
]

// % of body weight per week.
export const PACE_OPTIONS: Record<'lose' | 'gain', number[]> = {
  lose: [0.25, 0.5, 0.75, 1.0],
  gain: [0.25, 0.5],
}
export const DEFAULT_PACE: Record<'lose' | 'gain', number> = { lose: 0.5, gain: 0.25 }

export function isOneOf<T extends string>(value: unknown, options: { id: T }[]): value is T {
  return typeof value === 'string' && options.some((o) => o.id === value)
}

// Local calendar date as YYYY-MM-DD (not UTC).
export function localDateString(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86400000
}

// Average weekly change in lb over the last 28 days, as a least-squares slope
// so one salty day doesn't swing it. Null until there's a week of data.
export function weeklyChange(weights: BodyWeight[], today: string): number | null {
  const end = dayNumber(today)
  const pts = weights
    .map((w) => ({ x: dayNumber(w.logged_on), y: w.weight_lb }))
    .filter((p) => p.x <= end && p.x > end - 28)
  if (pts.length < 2) return null
  const xs = pts.map((p) => p.x)
  if (Math.max(...xs) - Math.min(...xs) < 7) return null

  const n = pts.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = pts.reduce((a, p) => a + p.y, 0) / n
  let num = 0
  let den = 0
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my)
    den += (p.x - mx) ** 2
  }
  return (num / den) * 7
}
