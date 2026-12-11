'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { isDay } from '@/lib/dates'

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

// Blank -> null, junk -> NaN.
function number(formData: FormData, key: string): number | null {
  const raw = text(formData, key)
  return raw === '' ? null : Number(raw)
}

function refresh() {
  revalidatePath('/food')
  revalidatePath('/stats')
}

export async function addEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  // The client sends the day it's looking at, in its own local calendar.
  const eatenOn = text(formData, 'eaten_on')
  const calories = number(formData, 'calories')
  const protein = number(formData, 'protein_g')
  const label = text(formData, 'label').slice(0, 60)

  if (!isDay(eatenOn)) return { error: 'Could not read the date.' }
  if (calories === null && protein === null) return { error: 'Enter calories or protein.' }
  if (calories !== null && !(Number.isFinite(calories) && calories >= 0 && calories <= 20000)) {
    return { error: 'Calories look off.' }
  }
  if (protein !== null && !(Number.isFinite(protein) && protein >= 0 && protein <= 1000)) {
    return { error: 'Protein looks off.' }
  }

  const { supabase, user } = await requireUser()
  const { error } = await supabase.from('nutrition_entries').insert({
    user_id: user.id,
    eaten_on: eatenOn,
    label: label || null,
    calories: Math.round(calories ?? 0),
    protein_g: Math.round((protein ?? 0) * 10) / 10,
  })
  if (error) return { error: 'Could not save. Try again.' }
  refresh()
  return { ok: true }
}

export async function deleteEntry(formData: FormData) {
  const id = text(formData, 'id')
  if (!id) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('nutrition_entries').delete().eq('id', id)
  if (error) throw error
  refresh()
}

// Saves the goal starting today. Blank numbers clear that goal from today on.
export async function saveGoal(_prev: FormState, formData: FormData): Promise<FormState> {
  const today = text(formData, 'today')
  const calories = number(formData, 'calories')
  const protein = number(formData, 'protein_g')
  const source = text(formData, 'source') === 'auto' ? 'auto' : 'manual'

  if (!isDay(today)) return { error: 'Could not read the date.' }
  if (calories !== null && !(Number.isInteger(calories) && calories >= 800 && calories <= 10000)) {
    return { error: 'Calories should be a whole number between 800 and 10,000.' }
  }
  if (protein !== null && !(Number.isInteger(protein) && protein >= 0 && protein <= 600)) {
    return { error: 'Protein should be a whole number up to 600 g.' }
  }

  const { supabase, user } = await requireUser()
  const { error } = await supabase
    .from('nutrition_goals')
    .upsert(
      { user_id: user.id, effective_from: today, calories, protein_g: protein, source },
      { onConflict: 'user_id,effective_from' }
    )
  if (error) return { error: 'Could not save. Try again.' }
  refresh()
  revalidatePath('/food/goal')
  return { ok: true }
}
