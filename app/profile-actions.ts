'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { displayToLbs, ftInToCm, type UnitSystem } from '@/lib/units'
import {
  ACTIVITY_LEVELS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  PACE_OPTIONS,
  SEX_OPTIONS,
  isOneOf,
} from '@/lib/profile'

export type FormState = { ok?: boolean; error?: string }

async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')
  return { supabase, user }
}

function text(formData: FormData, key: string): string {
  return ((formData.get(key) as string) ?? '').trim()
}

// Blank -> null, junk -> NaN so callers can reject it.
function number(formData: FormData, key: string): number | null {
  const raw = text(formData, key)
  return raw === '' ? null : Number(raw)
}

function unitOf(formData: FormData, key: string): UnitSystem {
  return text(formData, key) === 'kg' ? 'kg' : 'lbs'
}

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const sex = text(formData, 'sex')
  const goal = text(formData, 'goal')
  const activity = text(formData, 'activity_level')
  const experience = text(formData, 'experience')

  const birthYear = number(formData, 'birth_year')
  if (birthYear !== null && !(Number.isInteger(birthYear) && birthYear >= 1900 && birthYear <= new Date().getFullYear())) {
    return { error: 'Birth year looks off.' }
  }

  // Height comes in as cm, or ft + in, depending on the unit setting.
  let heightCm: number | null
  if (unitOf(formData, 'heightUnit') === 'kg') {
    heightCm = number(formData, 'heightCm')
  } else {
    const ft = number(formData, 'heightFt')
    const inches = number(formData, 'heightIn')
    heightCm = ft === null && inches === null ? null : ftInToCm(ft ?? 0, inches ?? 0)
  }
  if (heightCm !== null && !(heightCm >= 50 && heightCm <= 275)) {
    return { error: 'Height looks off.' }
  }

  const goalWeightDisplay = number(formData, 'goalWeightDisplay')
  const goalWeightLb =
    goalWeightDisplay === null ? null : Math.round(displayToLbs(goalWeightDisplay, unitOf(formData, 'goalWeightUnit')) * 100) / 100
  if (goalWeightLb !== null && !(goalWeightLb > 0 && goalWeightLb < 1500)) {
    return { error: 'Goal weight looks off.' }
  }

  // Pace only means something for lose/gain, and only from that goal's list.
  const goalValue = isOneOf(goal, GOAL_OPTIONS) ? goal : null
  const pace = number(formData, 'pace_pct')
  const paceValue =
    (goalValue === 'lose' || goalValue === 'gain') && pace !== null && PACE_OPTIONS[goalValue].includes(pace) ? pace : null

  const displayName = text(formData, 'display_name').slice(0, 60)

  const { supabase, user } = await requireUser()
  const { error } = await supabase.from('profiles').upsert({
    user_id: user.id,
    display_name: displayName || null,
    sex: isOneOf(sex, SEX_OPTIONS) ? sex : null,
    birth_year: birthYear,
    // Left out unless edited, so unit rounding never drifts the stored value.
    ...(text(formData, 'heightDirty') ? { height_cm: heightCm } : {}),
    goal: goalValue,
    ...(text(formData, 'goalWeightDirty') ? { goal_weight_lb: goalWeightLb } : {}),
    pace_pct: paceValue,
    activity_level: isOneOf(activity, ACTIVITY_LEVELS) ? activity : null,
    experience: isOneOf(experience, EXPERIENCE_OPTIONS) ? experience : null,
    updated_at: new Date().toISOString(),
  })
  if (error) return { error: 'Could not save. Try again.' }
  revalidatePath('/profile')
  return { ok: true }
}

export async function logWeight(_prev: FormState, formData: FormData): Promise<FormState> {
  const display = number(formData, 'weightDisplay')
  // The client sends its local date so late-night weigh-ins land on the right day.
  const loggedOn = text(formData, 'loggedOn')
  if (display === null) return { error: 'Enter a weight.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(loggedOn)) return { error: 'Could not read the date.' }

  const weightLb = Math.round(displayToLbs(display, unitOf(formData, 'weightUnit')) * 100) / 100
  if (!(weightLb > 0 && weightLb < 1500)) return { error: 'Weight looks off.' }

  const { supabase, user } = await requireUser()
  const { error } = await supabase
    .from('body_weights')
    .upsert({ user_id: user.id, logged_on: loggedOn, weight_lb: weightLb }, { onConflict: 'user_id,logged_on' })
  if (error) return { error: 'Could not save. Try again.' }
  revalidatePath('/profile')
  return { ok: true }
}
