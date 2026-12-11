'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'
import { saveGoal, type FormState } from '@/app/nutrition-actions'
import { suggestTargets, type ProteinMode } from '@/lib/nutrition'
import type { NutritionGoal, Profile } from '@/lib/types'

const PROTEIN_MODE_KEY = 'gym-journal:protein-mode'

const INPUT =
  'num w-full min-w-0 border-2 border-neutral-700 bg-transparent px-3 py-2.5 text-xl font-black focus:border-accent focus:outline-none'

function readMode(): ProteinMode {
  try {
    return localStorage.getItem(PROTEIN_MODE_KEY) === 'simple' ? 'simple' : 'default'
  } catch {
    return 'default'
  }
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between py-1.5 ${strong ? 'border-t-2 border-neutral-700 pt-2.5' : ''}`}>
      <span className={`k ${strong ? 'text-bg' : 'text-neutral-500'}`}>{label}</span>
      <span className={`num font-black ${strong ? 'text-xl text-accent' : 'text-base'}`}>{value}</span>
    </div>
  )
}

export default function GoalEditor({
  profile,
  currentWeightLb,
  current,
  today,
}: {
  profile: Profile | null
  currentWeightLb: number | null
  current: NutritionGoal | null
  today: string
}) {
  const [mode, setMode] = useState<ProteinMode>('default')
  useEffect(() => {
    function sync() {
      setMode(readMode())
    }
    sync()
  }, [])

  function selectMode(m: ProteinMode) {
    setMode(m)
    try {
      localStorage.setItem(PROTEIN_MODE_KEY, m)
    } catch {}
  }

  const [state, formAction, pending] = useActionState<FormState, FormData>(saveGoal, {})
  const year = Number(today.slice(0, 4))
  const suggestion = suggestTargets(profile, currentWeightLb, year, mode)
  const s = suggestion.ok ? suggestion.targets : null

  const [calories, setCalories] = useState(current?.calories?.toString() ?? '')
  const [protein, setProtein] = useState(current?.protein_g?.toString() ?? '')

  const isSuggested = s !== null && calories === String(s.calories) && protein === String(s.protein)

  return (
    <div className="md:grid md:grid-cols-2 md:gap-10">
      <section className="pt-[18px]">
        <div className="k text-neutral-500">Suggested</div>
        {s ? (
          <div className="mt-2">
            <Row label="BMR (Mifflin-St Jeor)" value={`${s.bmr.toLocaleString()} kcal`} />
            <Row label="Maintenance" value={`${s.maintenance.toLocaleString()} kcal`} />
            <Row
              label={profile?.goal === 'maintain' ? 'Adjustment' : profile?.goal === 'gain' ? 'Surplus' : 'Deficit'}
              value={`${s.adjustment >= 0 ? '+' : '−'}${Math.abs(s.adjustment).toLocaleString()} kcal`}
            />
            <Row label="Target" value={`${s.calories.toLocaleString()} kcal`} strong />
            <Row label="Protein" value={`${s.protein} g`} strong />
            {s.clamped && (
              <p className="mt-2 text-[12px] font-bold text-accent">
                Capped at your BMR, so you&apos;ll lose slower than the pace you picked.
              </p>
            )}
            <p className="mt-2 text-[12px] text-neutral-500">
              These are estimates. Most people land within about 10% of the formula. Adjust after a few weeks of weigh-ins.
            </p>
          </div>
        ) : (
          <p className="mt-2 text-[14px] leading-[1.5] text-neutral-500">
            Add your {suggestion.ok ? '' : suggestion.missing.join(', ')} on your{' '}
            <Link href="/profile" className="text-bg underline">
              profile
            </Link>{' '}
            to get suggested targets. You can still set numbers by hand.
          </p>
        )}

        <div className="mt-5 space-y-2">
          <div className="k text-neutral-500">Protein</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['default', 'Default'],
                ['simple', 'Simple: 1 g/lb'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => selectMode(id)}
                className={`border-2 px-3 py-2.5 text-[11px] font-extrabold tracking-wide uppercase ${
                  mode === id ? 'border-accent text-accent' : 'border-neutral-700 text-bg'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-neutral-500">
            Default is 1 g per lb on a cut and 0.8 g per lb otherwise, based on goal weight if you&apos;re well above it.
          </p>
        </div>
      </section>

      <section className="mt-6 border-t-2 border-neutral-700 pt-3.5 md:mt-[18px] md:border-t-0 md:pt-0">
        <form action={formAction} className="space-y-3">
          <div className="k text-neutral-500">Your targets · from today</div>
          <input type="hidden" name="today" value={today} />
          <input type="hidden" name="source" value={isSuggested ? 'auto' : 'manual'} />
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="k text-neutral-500">Calories (kcal)</span>
              <input
                name="calories"
                type="number"
                inputMode="numeric"
                min={0}
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className={`${INPUT} mt-1`}
              />
            </label>
            <label className="block">
              <span className="k text-neutral-500">Protein (g)</span>
              <input
                name="protein_g"
                type="number"
                inputMode="numeric"
                min={0}
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className={`${INPUT} mt-1`}
              />
            </label>
          </div>
          {s && !isSuggested && (
            <button
              type="button"
              onClick={() => {
                setCalories(String(s.calories))
                setProtein(String(s.protein))
              }}
              className="btn-outline block w-full px-4 py-3 text-left text-xs font-extrabold tracking-[0.06em] text-bg uppercase"
            >
              Use suggested · {s.calories.toLocaleString()} kcal / {s.protein} g
            </button>
          )}
          <button
            type="submit"
            disabled={pending}
            className="btn-primary block w-full px-[18px] py-[18px] text-left text-[15px] font-black tracking-[0.02em] uppercase"
          >
            {pending ? 'Saving…' : 'Save targets'}
          </button>
          <p className="text-[11px] text-neutral-500">
            {isSuggested ? 'Saved as the suggested numbers.' : 'Saved as your own numbers; they win over the suggestion.'} Leave a box
            empty for no goal. Past days keep the targets they had.
          </p>
          {state.error && <p className="text-[12px] font-bold text-accent">{state.error}</p>}
          {state.ok && !pending && <p className="k text-neutral-500">Saved ✓</p>}
        </form>
      </section>
    </div>
  )
}
