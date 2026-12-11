'use client'

import { useActionState, useState } from 'react'
import { saveProfile, type FormState } from '@/app/profile-actions'
import {
  ACTIVITY_LEVELS,
  DEFAULT_PACE,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  PACE_OPTIONS,
  SEX_OPTIONS,
} from '@/lib/profile'
import { cmToFtIn, formatWeight, unitLabel } from '@/lib/units'
import type { Goal, Profile } from '@/lib/types'
import { useUnits } from '../weight'

const INPUT =
  'num w-full min-w-0 border-2 border-neutral-700 bg-transparent px-3 py-2.5 text-base font-bold focus:border-accent focus:outline-none'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 border-b border-neutral-800 py-3.5">
      <p className="k text-neutral-500">{label}</p>
      {children}
    </div>
  )
}

// Row of toggle buttons backed by a hidden input. Tapping the active one clears it.
function Toggle<T extends string | number>({
  name,
  value,
  options,
  onChange,
  columns,
}: {
  name: string
  value: T | null
  options: { id: T; label: string }[]
  onChange: (v: T | null) => void
  columns?: number
}) {
  return (
    <>
      <input type="hidden" name={name} value={value ?? ''} />
      <div
        className="grid gap-2"
        style={columns === 1 ? undefined : { gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((opt) => {
          const active = value === opt.id
          return (
            <button
              key={String(opt.id)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? null : opt.id)}
              className={`border-2 px-3 py-2.5 text-[11px] font-extrabold tracking-wide uppercase ${
                columns === 1 ? 'text-left' : ''
              } ${active ? 'border-accent text-accent' : 'border-neutral-700 text-bg'}`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </>
  )
}

export default function ProfileForm({ profile }: { profile: Profile | null }) {
  const unit = useUnits()
  const [state, formAction, pending] = useActionState<FormState, FormData>(saveProfile, {})

  const [sex, setSex] = useState(profile?.sex ?? null)
  const [goal, setGoal] = useState<Goal | null>(profile?.goal ?? null)
  const [pace, setPace] = useState<number | null>(profile?.pace_pct ?? null)
  const [activity, setActivity] = useState(profile?.activity_level ?? null)
  const [experience, setExperience] = useState(profile?.experience ?? null)
  // Height and goal weight are rounded for display, so only send them once
  // edited; otherwise re-saving would drift the stored value.
  const [heightDirty, setHeightDirty] = useState(false)
  const [goalWeightDirty, setGoalWeightDirty] = useState(false)

  function selectGoal(g: Goal | null) {
    setGoal(g)
    if (g === 'lose' || g === 'gain') {
      setPace((p) => (p !== null && PACE_OPTIONS[g].includes(p) ? p : DEFAULT_PACE[g]))
    } else {
      setPace(null)
    }
  }

  const height = profile?.height_cm ?? null
  const ftIn = height === null ? null : cmToFtIn(height)

  return (
    <form action={formAction}>
      <div className="k text-neutral-500">Stats &amp; goal</div>

      <Field label="Display name">
        <input name="display_name" defaultValue={profile?.display_name ?? ''} maxLength={60} className={INPUT} />
      </Field>

      <Field label="Sex (used for calorie math)">
        <Toggle name="sex" value={sex} options={SEX_OPTIONS} onChange={setSex} />
      </Field>

      <Field label="Birth year">
        <input
          name="birth_year"
          type="number"
          inputMode="numeric"
          min={1900}
          max={new Date().getFullYear()}
          placeholder="1995"
          defaultValue={profile?.birth_year ?? ''}
          className={INPUT}
        />
      </Field>

      <Field label="Height">
        <input type="hidden" name="heightUnit" value={unit} />
        {heightDirty && <input type="hidden" name="heightDirty" value="1" />}
        {unit === 'kg' ? (
          <div key="cm" className="flex items-center gap-2">
            <input
              name="heightCm"
              min={0}
              type="number"
              inputMode="decimal"
              placeholder="180"
              defaultValue={height === null ? '' : Math.round(height)}
              onChange={() => setHeightDirty(true)}
              className={INPUT}
            />
            <span className="k text-neutral-500">cm</span>
          </div>
        ) : (
          <div key="ftin" className="flex items-center gap-2">
            <input
              name="heightFt"
              min={0}
              type="number"
              inputMode="numeric"
              placeholder="5"
              defaultValue={ftIn?.ft ?? ''}
              onChange={() => setHeightDirty(true)}
              className={INPUT}
            />
            <span className="k text-neutral-500">ft</span>
            <input
              name="heightIn"
              min={0}
              type="number"
              inputMode="numeric"
              placeholder="10"
              defaultValue={ftIn?.inches ?? ''}
              onChange={() => setHeightDirty(true)}
              className={INPUT}
            />
            <span className="k text-neutral-500">in</span>
          </div>
        )}
      </Field>

      <Field label="Goal">
        <Toggle name="goal" value={goal} options={GOAL_OPTIONS} onChange={selectGoal} />
      </Field>

      {(goal === 'lose' || goal === 'gain') && (
        <Field label="Pace · % of body weight per week">
          <Toggle
            name="pace_pct"
            value={pace}
            options={PACE_OPTIONS[goal].map((p) => ({ id: p, label: `${p}%` }))}
            onChange={setPace}
          />
        </Field>
      )}

      <Field label={`Goal weight (${unitLabel(unit)})`}>
        <input type="hidden" name="goalWeightUnit" value={unit} />
        {goalWeightDirty && <input type="hidden" name="goalWeightDirty" value="1" />}
        <input
          key={unit}
          name="goalWeightDisplay"
          min={0}
          type="number"
          inputMode="decimal"
          placeholder={unitLabel(unit)}
          defaultValue={profile?.goal_weight_lb == null ? '' : formatWeight(profile.goal_weight_lb, unit)}
          onChange={() => setGoalWeightDirty(true)}
          className={INPUT}
        />
      </Field>

      <Field label="Activity level">
        <Toggle name="activity_level" value={activity} options={ACTIVITY_LEVELS} onChange={setActivity} columns={1} />
      </Field>

      <Field label="Training experience">
        <Toggle name="experience" value={experience} options={EXPERIENCE_OPTIONS} onChange={setExperience} />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="btn-primary mt-5 block w-full px-[18px] py-[18px] text-left text-[15px] font-black tracking-[0.02em] uppercase"
      >
        {pending ? 'Saving…' : 'Save profile'}
      </button>
      {state.error && <p className="mt-2 text-[12px] font-bold text-accent">{state.error}</p>}
      {state.ok && !pending && <p className="k mt-2 text-neutral-500">Saved ✓</p>}
    </form>
  )
}
