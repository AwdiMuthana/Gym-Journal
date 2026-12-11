// Calorie and protein targets. Plain functions only (no React or Supabase)
// so they're easy to test.
import type { ActivityLevel, Goal, Profile, Sex } from './types'
import { ACTIVITY_LEVELS, DEFAULT_PACE } from './profile'

const KG_PER_LB = 1 / 2.2046226218
// ~3,500 kcal per lb, spread over 7 days.
const KCAL_PER_LB_PER_WEEK = 500

export type ProteinMode = 'default' | 'simple'

// Mifflin-St Jeor.
export function bmr(sex: Sex, weightLb: number, heightCm: number, age: number): number {
  const kg = weightLb * KG_PER_LB
  return 10 * kg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)
}

export function activityFactor(level: ActivityLevel): number {
  return ACTIVITY_LEVELS.find((a) => a.id === level)!.factor
}

export function tdee(bmrKcal: number, level: ActivityLevel): number {
  return bmrKcal * activityFactor(level)
}

// Daily kcal change for a goal: negative when losing, positive when gaining.
export function goalAdjustment(goal: Goal, weightLb: number, pacePct: number | null): number {
  if (goal === 'maintain') return 0
  const pace = pacePct ?? DEFAULT_PACE[goal]
  const lbPerWeek = (pace / 100) * weightLb
  const kcal = lbPerWeek * KCAL_PER_LB_PER_WEEK
  return goal === 'lose' ? -kcal : kcal
}

export function roundTo10(n: number): number {
  return Math.round(n / 10) * 10
}

// g/day. Above 20% over goal weight, base it on goal weight so it stays realistic.
export function proteinTarget(
  goal: Goal,
  weightLb: number,
  goalWeightLb: number | null,
  mode: ProteinMode = 'default'
): number {
  const perLb = mode === 'simple' || goal === 'lose' ? 1.0 : 0.8
  const base = goalWeightLb !== null && weightLb > goalWeightLb * 1.2 ? goalWeightLb : weightLb
  return Math.round(base * perLb)
}

export function ageFromBirthYear(birthYear: number, currentYear: number): number {
  return currentYear - birthYear
}

export type TargetBreakdown = {
  bmr: number
  maintenance: number
  adjustment: number
  calories: number
  protein: number
  // True when the pace would have gone below BMR and was capped.
  clamped: boolean
}

export type SuggestResult =
  | { ok: true; targets: TargetBreakdown }
  | { ok: false; missing: string[] }

export function suggestTargets(
  profile: Pick<Profile, 'sex' | 'birth_year' | 'height_cm' | 'goal' | 'goal_weight_lb' | 'pace_pct' | 'activity_level'> | null,
  currentWeightLb: number | null,
  currentYear: number,
  proteinMode: ProteinMode = 'default'
): SuggestResult {
  const missing: string[] = []
  if (!profile?.sex) missing.push('sex')
  if (!profile?.birth_year) missing.push('birth year')
  if (!profile?.height_cm) missing.push('height')
  if (!profile?.activity_level) missing.push('activity level')
  if (!profile?.goal) missing.push('goal')
  if (currentWeightLb === null) missing.push('a weigh-in')
  if (missing.length > 0 || !profile || currentWeightLb === null) return { ok: false, missing }

  const age = ageFromBirthYear(profile.birth_year!, currentYear)
  const b = bmr(profile.sex!, currentWeightLb, profile.height_cm!, age)
  const maintenance = tdee(b, profile.activity_level!)
  const adjustment = goalAdjustment(profile.goal!, currentWeightLb, profile.pace_pct)
  const raw = maintenance + adjustment
  const clamped = raw < b
  const calories = roundTo10(clamped ? b : raw)

  return {
    ok: true,
    targets: {
      bmr: roundTo10(b),
      maintenance: roundTo10(maintenance),
      adjustment: roundTo10(clamped ? b - maintenance : adjustment),
      calories,
      protein: proteinTarget(profile.goal!, currentWeightLb, profile.goal_weight_lb, proteinMode),
      clamped,
    },
  }
}

// TODO: after 3+ weeks of weigh-ins and food logs, compare the real weight
// trend to what the targets predicted and suggest a correction
// ("You're losing 0.3%/week, not 0.5%. Drop 150 kcal?").

export type GoalRow = { effective_from: string; calories: number | null; protein_g: number | null }

// The goal for a day is the row with the latest effective_from on or before it.
export function goalForDay<T extends GoalRow>(goals: T[], day: string): T | null {
  let best: T | null = null
  for (const g of goals) {
    if (g.effective_from <= day && (!best || g.effective_from > best.effective_from)) best = g
  }
  return best
}

export type DayTotal = { day: string; calories: number; protein: number }

// Sum entries per day. Days with no entries are left out, not zero.
export function dailyTotals(entries: { eaten_on: string; calories: number; protein_g: number }[]): DayTotal[] {
  const map = new Map<string, DayTotal>()
  for (const e of entries) {
    const t = map.get(e.eaten_on) ?? { day: e.eaten_on, calories: 0, protein: 0 }
    t.calories += e.calories
    t.protein += e.protein_g
    map.set(e.eaten_on, t)
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day))
}

export function averages(days: DayTotal[]): { calories: number; protein: number } | null {
  if (days.length === 0) return null
  return {
    calories: Math.round(days.reduce((s, d) => s + d.calories, 0) / days.length),
    protein: Math.round(days.reduce((s, d) => s + d.protein, 0) / days.length),
  }
}

// Only days that have both an entry and a goal count toward the totals.
export function hitRates(days: DayTotal[], goals: GoalRow[]) {
  let proteinHit = 0
  let proteinDays = 0
  let caloriesHit = 0
  let caloriesDays = 0
  for (const d of days) {
    const g = goalForDay(goals, d.day)
    if (!g) continue
    if (g.protein_g) {
      proteinDays++
      if (d.protein >= g.protein_g) proteinHit++
    }
    if (g.calories) {
      caloriesDays++
      if (Math.abs(d.calories - g.calories) <= g.calories * 0.1) caloriesHit++
    }
  }
  return { proteinHit, proteinDays, caloriesHit, caloriesDays }
}
