'use client'

import { useActionState } from 'react'
import { addEntry, deleteEntry, type FormState } from '@/app/nutrition-actions'
import type { NutritionEntry, RecentMeal } from '@/lib/types'

const INPUT =
  'num w-full min-w-0 border-2 border-neutral-700 bg-transparent px-3 py-2.5 text-base font-bold focus:border-accent focus:outline-none'

export function AddFoodForm({ day }: { day: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(addEntry, {})

  return (
    <form action={formAction} className="space-y-2">
      <div className="k text-neutral-500">Add food</div>
      <input type="hidden" name="eaten_on" value={day} />
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="sr-only">Calories</span>
          <input name="calories" type="number" inputMode="numeric" min={0} placeholder="kcal" className={INPUT} />
        </label>
        <label className="block">
          <span className="sr-only">Protein (g)</span>
          <input name="protein_g" type="number" inputMode="decimal" min={0} step="0.1" placeholder="protein g" className={INPUT} />
        </label>
      </div>
      <label className="block">
        <span className="sr-only">Label</span>
        <input name="label" maxLength={60} placeholder="Label (optional) · Chicken bowl" className={INPUT} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="btn-primary block w-full px-[18px] py-4 text-left text-[15px] font-black tracking-[0.02em] uppercase"
      >
        {pending ? 'Adding…' : 'Add +'}
      </button>
      {state.error && <p className="text-[12px] font-bold text-accent">{state.error}</p>}
    </form>
  )
}

function RecentChip({ day, meal }: { day: string; meal: RecentMeal }) {
  const [, formAction, pending] = useActionState<FormState, FormData>(addEntry, {})
  return (
    <form action={formAction}>
      <input type="hidden" name="eaten_on" value={day} />
      <input type="hidden" name="label" value={meal.label} />
      <input type="hidden" name="calories" value={meal.calories} />
      <input type="hidden" name="protein_g" value={meal.protein_g} />
      <button
        type="submit"
        disabled={pending}
        title={`${meal.calories} kcal · ${meal.protein_g} g protein`}
        className="btn-outline max-w-[220px] truncate px-3 py-2 text-[11px] font-extrabold tracking-wide text-bg uppercase"
      >
        + {meal.label}
      </button>
    </form>
  )
}

export function RecentChips({ day, meals }: { day: string; meals: RecentMeal[] }) {
  if (meals.length === 0) return null
  return (
    <div className="mt-4">
      <div className="k mb-2 text-neutral-500">Recent</div>
      <div className="flex flex-wrap gap-2">
        {meals.map((m) => (
          <RecentChip key={m.label} day={day} meal={m} />
        ))}
      </div>
    </div>
  )
}

export function EntryList({ entries }: { entries: NutritionEntry[] }) {
  return (
    <div>
      <div className="k text-neutral-500">Logged</div>
      {entries.length === 0 ? (
        <p className="py-4 text-sm text-neutral-500">Nothing logged for this day.</p>
      ) : (
        entries.map((e) => (
          <div key={e.id} className="flex items-center justify-between gap-3 border-b border-neutral-800 py-3">
            <span className="min-w-0 truncate text-base font-extrabold uppercase">{e.label || 'Food'}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="num text-sm font-black">
                {e.calories} <span className="text-neutral-500">kcal</span> · {e.protein_g} <span className="text-neutral-500">g</span>
              </span>
              <form action={deleteEntry}>
                <input type="hidden" name="id" value={e.id} />
                <button type="submit" aria-label={`Delete ${e.label || 'entry'}`} className="px-1 text-lg font-black text-neutral-500 hover:text-accent">
                  ×
                </button>
              </form>
            </span>
          </div>
        ))
      )}
    </div>
  )
}
