import { describe, expect, it } from 'vitest'
import {
  averages,
  bmr,
  dailyTotals,
  goalAdjustment,
  goalForDay,
  hitRates,
  proteinTarget,
  suggestTargets,
  tdee,
} from './nutrition'

const LB_PER_KG = 2.2046226218

describe('bmr', () => {
  it('matches Mifflin-St Jeor for men', () => {
    // 80 kg, 180 cm, 30 y: 800 + 1125 - 150 + 5
    expect(bmr('male', 80 * LB_PER_KG, 180, 30)).toBeCloseTo(1780, 5)
  })
  it('matches Mifflin-St Jeor for women', () => {
    // 60 kg, 165 cm, 25 y: 600 + 1031.25 - 125 - 161
    expect(bmr('female', 60 * LB_PER_KG, 165, 25)).toBeCloseTo(1345.25, 5)
  })
})

describe('tdee', () => {
  it('applies the activity factor', () => {
    expect(tdee(1000, 'sedentary')).toBeCloseTo(1200)
    expect(tdee(1000, 'moderate')).toBeCloseTo(1550)
    expect(tdee(1000, 'extra')).toBeCloseTo(1900)
  })
})

describe('goalAdjustment', () => {
  it('is zero for maintain', () => {
    expect(goalAdjustment('maintain', 200, null)).toBe(0)
  })
  it('uses pace x weight x 500 for a cut', () => {
    // 0.5% of 200 lb = 1 lb/week = 500 kcal/day
    expect(goalAdjustment('lose', 200, 0.5)).toBeCloseTo(-500)
  })
  it('defaults pace when none is set', () => {
    expect(goalAdjustment('lose', 200, null)).toBeCloseTo(-500)
    expect(goalAdjustment('gain', 200, null)).toBeCloseTo(250)
  })
})

describe('proteinTarget', () => {
  it('is 1 g/lb on a cut and 0.8 otherwise', () => {
    expect(proteinTarget('lose', 180, null)).toBe(180)
    expect(proteinTarget('gain', 180, null)).toBe(144)
  })
  it('simple mode is 1 g/lb always', () => {
    expect(proteinTarget('maintain', 180, null, 'simple')).toBe(180)
  })
  it('uses goal weight when more than 20% above it', () => {
    expect(proteinTarget('lose', 300, 200)).toBe(200)
    expect(proteinTarget('lose', 230, 200)).toBe(230)
  })
})

describe('suggestTargets', () => {
  const profile = {
    sex: 'male' as const,
    birth_year: 1996,
    height_cm: 180,
    goal: 'lose' as const,
    goal_weight_lb: null,
    pace_pct: 0.5,
    activity_level: 'moderate' as const,
  }

  it('lists what is missing', () => {
    const r = suggestTargets({ ...profile, sex: null, height_cm: null }, null, 2026)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.missing).toEqual(['sex', 'height', 'a weigh-in'])
  })

  it('works out a rounded target', () => {
    const r = suggestTargets(profile, 80 * LB_PER_KG, 2026)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    // BMR 1780, TDEE 2759, deficit ~441
    expect(r.targets.bmr).toBe(1780)
    expect(r.targets.maintenance).toBe(2760)
    expect(r.targets.calories).toBe(2320)
    expect(r.targets.calories % 10).toBe(0)
    expect(r.targets.clamped).toBe(false)
  })

  it('never goes below BMR', () => {
    const r = suggestTargets({ ...profile, activity_level: 'sedentary', pace_pct: 1.0 }, 300, 2026)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.targets.clamped).toBe(true)
    expect(r.targets.calories).toBe(r.targets.bmr)
  })
})

describe('goalForDay', () => {
  const goals = [
    { effective_from: '2026-12-01', calories: 2000, protein_g: 150 },
    { effective_from: '2026-12-10', calories: 2200, protein_g: 160 },
  ]
  it('picks the latest goal on or before the day', () => {
    expect(goalForDay(goals, '2026-12-05')?.calories).toBe(2000)
    expect(goalForDay(goals, '2026-12-10')?.calories).toBe(2200)
    expect(goalForDay(goals, '2026-11-30')).toBeNull()
  })
})

describe('daily totals', () => {
  const entries = [
    { eaten_on: '2026-12-01', calories: 500, protein_g: 40 },
    { eaten_on: '2026-12-01', calories: 700, protein_g: 60 },
    { eaten_on: '2026-12-03', calories: 2000, protein_g: 150 },
  ]
  it('skips empty days in the average', () => {
    const days = dailyTotals(entries)
    expect(days).toHaveLength(2)
    expect(averages(days)).toEqual({ calories: 1600, protein: 125 })
  })
  it('counts hit rates against the goal for each day', () => {
    const days = dailyTotals(entries)
    const r = hitRates(days, [{ effective_from: '2026-12-01', calories: 2000, protein_g: 120 }])
    expect(r).toEqual({ proteinHit: 1, proteinDays: 2, caloriesHit: 1, caloriesDays: 2 })
  })
})
