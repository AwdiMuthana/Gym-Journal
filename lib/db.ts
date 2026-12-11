import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import type { PlanWithDays, DayWithExercises, Profile, BodyWeight, NutritionEntry, NutritionGoal, RecentMeal } from './types'
import { TZ_COOKIE, todayIn } from './dates'

export async function getPlanWithDays(planId: string): Promise<PlanWithDays | null> {
  const supabase = await createClient()
  const { data: plan, error: planErr } = await supabase
    .from('plans')
    .select('*')
    .eq('id', planId)
    .single()
  if (planErr || !plan) return null

  const { data: days, error: daysErr } = await supabase
    .from('days')
    .select('*')
    .eq('plan_id', planId)
    .order('position', { ascending: true })
  if (daysErr) throw daysErr

  const dayIds = (days ?? []).map((d) => d.id)
  const { data: exercises, error: exErr } = dayIds.length
    ? await supabase
        .from('exercises')
        .select('*')
        .in('day_id', dayIds)
        .order('position', { ascending: true })
    : { data: [], error: null }
  if (exErr) throw exErr

  const daysWithExercises: DayWithExercises[] = (days ?? []).map((day) => ({
    ...day,
    exercises: (exercises ?? []).filter((ex) => ex.day_id === day.id),
  }))

  return { ...plan, days: daysWithExercises }
}

export async function getDayWithExercises(dayId: string): Promise<DayWithExercises | null> {
  const supabase = await createClient()
  const { data: day, error: dayErr } = await supabase
    .from('days')
    .select('*')
    .eq('id', dayId)
    .single()
  if (dayErr || !day) return null

  const { data: exercises, error: exErr } = await supabase
    .from('exercises')
    .select('*')
    .eq('day_id', dayId)
    .order('position', { ascending: true })
  if (exErr) throw exErr

  return { ...day, exercises: exercises ?? [] }
}

export async function getLastSetsForExercise(exerciseId: string): Promise<{
  performed_at: string
  sets: { weight: number | null; reps: number | null; notes: string | null }[]
} | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('set_logs')
    .select('weight, reps, notes, set_number, sessions!inner(performed_at)')
    .eq('exercise_id', exerciseId)
    .order('set_number', { ascending: true })
  if (error || !data || data.length === 0) return null

  // Group by session, take most recent
  type Row = { weight: number | null; reps: number | null; notes: string | null; set_number: number; sessions: { performed_at: string } | null }
  const rows = data as unknown as Row[]
  const sessions = new Map<string, Row[]>()
  for (const row of rows) {
    const key = row.sessions?.performed_at ?? ''
    if (!sessions.has(key)) sessions.set(key, [])
    sessions.get(key)!.push(row)
  }
  const sorted = [...sessions.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  if (sorted.length === 0) return null
  const [performed_at, rowsForSession] = sorted[0]
  return {
    performed_at,
    sets: rowsForSession.map((r) => ({ weight: r.weight, reps: r.reps, notes: r.notes })),
  }
}
export type SessionListItem = {
  id: string
  performed_at: string
  day_name: string | null
  plan_name: string | null
  total_sets: number
}

export async function getSessionsList(): Promise<SessionListItem[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('sessions')
    .select('id, performed_at, day_id, days(name, plans(name)), set_logs(id)')
    .order('performed_at', { ascending: false })
  if (error) throw error
  type Row = {
    id: string
    performed_at: string
    day_id: string | null
    days: { name: string; plans: { name: string } | null } | null
    set_logs: { id: string }[]
  }
  return ((data ?? []) as unknown as Row[]).map((row) => ({
    id: row.id,
    performed_at: row.performed_at,
    day_name: row.days?.name ?? null,
    plan_name: row.days?.plans?.name ?? null,
    total_sets: row.set_logs?.length ?? 0,
  }))
}

export type SessionDetail = {
  id: string
  performed_at: string
  day_name: string | null
  plan_name: string | null
  exercises: {
    exercise_id: string | null
    exercise_name: string
    sets: {
      id: string
      set_number: number
      weight: number | null
      reps: number | null
      notes: string | null
    }[]
  }[]
}

export async function getSessionDetail(sessionId: string): Promise<SessionDetail | null> {
  const supabase = await createClient()
  const { data: session, error: sErr } = await supabase
    .from('sessions')
    .select('id, performed_at, day_id, days(name, plans(name))')
    .eq('id', sessionId)
    .single()
  if (sErr || !session) return null

  const { data: logs, error: lErr } = await supabase
    .from('set_logs')
    .select('id, exercise_id, exercise_name, set_number, weight, reps, notes')
    .eq('session_id', sessionId)
    .order('set_number', { ascending: true })
  if (lErr) throw lErr

  // Group by exercise
  type Log = {
    id: string
    exercise_id: string | null
    exercise_name: string
    set_number: number
    weight: number | null
    reps: number | null
    notes: string | null
  }
  const grouped = new Map<string, { exercise_id: string | null; exercise_name: string; sets: Log[] }>()
  for (const log of (logs ?? []) as Log[]) {
    const key = log.exercise_id ?? log.exercise_name
    if (!grouped.has(key)) {
      grouped.set(key, {
        exercise_id: log.exercise_id,
        exercise_name: log.exercise_name,
        sets: [],
      })
    }
    grouped.get(key)!.sets.push(log)
  }

  type SessionRow = {
    id: string
    performed_at: string
    day_id: string | null
    days: { name: string; plans: { name: string } | null } | null
  }
  const s = session as unknown as SessionRow

  return {
    id: s.id,
    performed_at: s.performed_at,
    day_name: s.days?.name ?? null,
    plan_name: s.days?.plans?.name ?? null,
    exercises: [...grouped.values()].map((ex) => ({
      exercise_id: ex.exercise_id,
      exercise_name: ex.exercise_name,
      sets: ex.sets.map((s) => ({
        id: s.id,
        set_number: s.set_number,
        weight: s.weight,
        reps: s.reps,
        notes: s.notes,
      })),
    })),
  }
}

export type ExerciseOption = {
  key: string
  name: string
  session_count: number
}


export function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

export async function getLoggedExercises(): Promise<ExerciseOption[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('set_logs')
    .select('exercise_name, session_id')
    .order('created_at', { ascending: false })
  if (error) throw error

  type Row = { exercise_name: string; session_id: string }
  const rows = (data ?? []) as Row[]

  const groups = new Map<string, { name: string; sessionIds: Set<string> }>()
  for (const row of rows) {
    const key = normalizeExerciseName(row.exercise_name)
    if (!key) continue
    if (!groups.has(key)) {
      groups.set(key, { name: row.exercise_name.trim(), sessionIds: new Set() })
    }
    groups.get(key)!.sessionIds.add(row.session_id)
  }

  return [...groups.entries()]
    .map(([key, v]) => ({ key, name: v.name, session_count: v.sessionIds.size }))
    .sort((a, b) => b.session_count - a.session_count)
}

// 1RM formula (Epley)
function estimate1RM(weight: number, reps: number): number {
  if (reps <= 1) return weight
  return weight * (1 + reps / 30)
}

export type ProgressPoint = {
  date: string
  performed_at_label: string
  top_weight: number | null
  est_1rm: number | null
  volume: number
}

export async function getExerciseProgress(exerciseKey: string): Promise<ProgressPoint[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('set_logs')
    .select('weight, reps, exercise_name, sessions!inner(id, performed_at)')
  if (error) throw error

  type Row = { weight: number | null; reps: number | null; exercise_name: string; sessions: { id: string; performed_at: string } | null }
  const rows = (data ?? []) as unknown as Row[]

  const bySession = new Map<string, { performed_at: string; sets: { weight: number; reps: number }[] }>()
  for (const row of rows) {
    if (!row.sessions) continue
    if (row.weight === null || row.reps === null) continue
    if (normalizeExerciseName(row.exercise_name) !== exerciseKey) continue
    const sid = row.sessions.id
    if (!bySession.has(sid)) {
      bySession.set(sid, { performed_at: row.sessions.performed_at, sets: [] })
    }
    bySession.get(sid)!.sets.push({ weight: row.weight, reps: row.reps })
  }

  const points: ProgressPoint[] = [...bySession.values()].map((s) => {
    const topWeight = Math.max(...s.sets.map((x) => x.weight))
    const est = Math.max(...s.sets.map((x) => estimate1RM(x.weight, x.reps)))
    const volume = s.sets.reduce((sum, x) => sum + x.weight * x.reps, 0)
    const d = new Date(s.performed_at)
    return {
      date: s.performed_at,
      performed_at_label: d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }),
      top_weight: topWeight,
      est_1rm: Math.round(est * 10) / 10,
      volume,
    }
  }).sort((a, b) => a.date.localeCompare(b.date))

  return points
}

export type PRItem = {
  key: string
  exercise_name: string
  best_weight: number
  best_reps: number
  performed_at: string
}

export async function getPRs(): Promise<PRItem[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('set_logs')
    .select('exercise_name, weight, reps, sessions!inner(performed_at)')
    .not('weight', 'is', null)
  if (error) throw error

  type Row = { exercise_name: string; weight: number; reps: number | null; sessions: { performed_at: string } | null }
  const rows = ((data ?? []) as unknown as Row[])
    .filter((r) => r.sessions)
    .sort((a, b) => a.sessions!.performed_at.localeCompare(b.sessions!.performed_at))

  const bestPerExercise = new Map<string, PRItem>()
  for (const row of rows) {
    const key = normalizeExerciseName(row.exercise_name)
    if (!key) continue
    const existing = bestPerExercise.get(key)
    if (!existing || row.weight > existing.best_weight) {
      bestPerExercise.set(key, {
        key,
        exercise_name: row.exercise_name.trim(),
        best_weight: row.weight,
        best_reps: row.reps ?? 0,
        performed_at: row.sessions!.performed_at,
      })
    }
  }

  return [...bestPerExercise.values()].sort((a, b) => b.best_weight - a.best_weight)
}

export async function getLastSetsForExerciseName(name: string): Promise<{ performed_at: string; sets: { weight: number | null; reps: number | null; notes: string | null }[] } | null> {
  const supabase = await createClient()
  const trimmed = name.trim()
  if (!trimmed) return null
  const key = trimmed.toLowerCase().replace(/\s+/g, ' ')

  const { data, error } = await supabase
    .from('set_logs')
    .select('weight, reps, notes, set_number, exercise_name, sessions!inner(performed_at)')
    .ilike('exercise_name', trimmed)
    .order('set_number', { ascending: true })
  if (error || !data) return null

  type Row = { weight: number | null; reps: number | null; notes: string | null; set_number: number; exercise_name: string; sessions: { performed_at: string } | null }
  const rows = data as unknown as Row[]
  const matching = rows.filter((r) => r.exercise_name.trim().toLowerCase().replace(/\s+/g, ' ') === key)
  if (matching.length === 0) return null

  const sessions = new Map<string, Row[]>()
  for (const row of matching) {
    const sKey = row.sessions?.performed_at ?? ''
    if (!sessions.has(sKey)) sessions.set(sKey, [])
    sessions.get(sKey)!.push(row)
  }
  const sorted = [...sessions.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  if (sorted.length === 0) return null
  const [performed_at, rowsForSession] = sorted[0]
  return {
    performed_at,
    sets: rowsForSession.map((r) => ({ weight: r.weight, reps: r.reps, notes: r.notes })),
  }
}
export async function getMostRecentSessionId(): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('sessions')
    .select('id')
    .order('performed_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error || !data) return null
  return data.id
}
// Numeric columns can come back as strings; coerce them.
function num(v: unknown): number | null {
  return v === null || v === undefined ? null : Number(v)
}

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('profiles').select('*').maybeSingle()
  if (error) throw error
  if (!data) return null
  return {
    ...data,
    height_cm: num(data.height_cm),
    goal_weight_lb: num(data.goal_weight_lb),
    pace_pct: num(data.pace_pct),
  } as Profile
}

export async function getBodyWeights(): Promise<BodyWeight[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('body_weights')
    .select('id, logged_on, weight_lb')
    .order('logged_on', { ascending: true })
  if (error) throw error
  return (data ?? []).map((r) => ({ id: r.id, logged_on: r.logged_on, weight_lb: Number(r.weight_lb) }))
}

// Today for the signed-in user, from the tz cookie the client sets.
export async function getToday(): Promise<string> {
  const store = await cookies()
  return todayIn(store.get(TZ_COOKIE)?.value)
}

function toEntry(r: Record<string, unknown>): NutritionEntry {
  return {
    id: r.id as string,
    eaten_on: r.eaten_on as string,
    label: (r.label as string | null) ?? null,
    calories: Number(r.calories),
    protein_g: Number(r.protein_g),
    created_at: r.created_at as string,
  }
}

export async function getNutritionEntries(from: string, to: string): Promise<NutritionEntry[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('nutrition_entries')
    .select('id, eaten_on, label, calories, protein_g, created_at')
    .gte('eaten_on', from)
    .lte('eaten_on', to)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map(toEntry)
}

// Last few distinct labelled meals, newest first, for one-tap re-adding.
export async function getRecentMeals(limit = 8): Promise<RecentMeal[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('nutrition_entries')
    .select('label, calories, protein_g')
    .not('label', 'is', null)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  const seen = new Set<string>()
  const out: RecentMeal[] = []
  for (const r of data ?? []) {
    const label = (r.label as string).trim()
    const key = label.toLowerCase()
    if (!label || seen.has(key)) continue
    seen.add(key)
    out.push({ label, calories: Number(r.calories), protein_g: Number(r.protein_g) })
    if (out.length >= limit) break
  }
  return out
}

export async function getNutritionGoals(): Promise<NutritionGoal[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('nutrition_goals')
    .select('id, effective_from, calories, protein_g, source')
    .order('effective_from', { ascending: true })
  if (error) throw error
  return (data ?? []).map((r) => ({
    id: r.id,
    effective_from: r.effective_from,
    calories: r.calories === null ? null : Number(r.calories),
    protein_g: r.protein_g === null ? null : Number(r.protein_g),
    source: r.source,
  }))
}

