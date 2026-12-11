'use client'

import { useActionState, useEffect, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { logWeight, type FormState } from '@/app/profile-actions'
import { localDateString, weeklyChange } from '@/lib/profile'
import { formatWeight, toDisplayNumber, unitLabel } from '@/lib/units'
import type { BodyWeight } from '@/lib/types'
import { Weight, WeightInput, useUnits } from '../weight'

const AXIS_TICK = { fill: 'var(--color-neutral-500)', fontSize: 10, fontWeight: 800 }

export default function WeightLog({ weights, goalWeightLb }: { weights: BodyWeight[]; goalWeightLb: number | null }) {
  const unit = useUnits()
  const [state, formAction, pending] = useActionState<FormState, FormData>(logWeight, {})
  // Local date is only known on the client.
  const [today, setToday] = useState<string | null>(null)
  useEffect(() => {
    function sync() {
      setToday(localDateString())
    }
    sync()
  }, [])

  const latest = weights.at(-1) ?? null
  const todayEntry = today ? weights.find((w) => w.logged_on === today) ?? null : null
  const toGoal = latest && goalWeightLb !== null ? latest.weight_lb - goalWeightLb : null
  const trend = today ? weeklyChange(weights, today) : null

  return (
    <div>
      <div className="k text-neutral-500">Body weight</div>
      <div className="num mt-1.5 text-[64px] leading-[0.85] font-black tracking-[-0.05em]">
        {latest ? <Weight lbs={latest.weight_lb} suffix={false} /> : '–'}
        <span className="k ml-2 tracking-[0.14em] text-neutral-500">{unitLabel(unit)}</span>
      </div>
      <div className="k mt-2 space-x-2 text-neutral-500">
        {toGoal !== null && (
          <span className="text-accent">
            {Math.abs(toGoal) < 0.05 ? 'At goal' : `${formatWeight(Math.abs(toGoal), unit)} ${unitLabel(unit)} to goal`}
          </span>
        )}
        {trend !== null && (
          <span>
            {trend >= 0 ? '+' : '−'}
            {formatWeight(Math.round(Math.abs(trend) * 10) / 10, unit)} {unitLabel(unit)}/week · last 4 weeks
          </span>
        )}
        {!latest && <span>No weigh-ins yet</span>}
      </div>

      <form action={formAction} className="mt-4">
        <label className="k text-neutral-500" htmlFor="weightDisplay">
          Log today&apos;s weight
        </label>
        <div className="mt-1.5 flex gap-2">
          <WeightInput
            key={todayEntry?.weight_lb ?? 'none'}
            id="weightDisplay"
            name="weight"
            defaultValueLbs={todayEntry?.weight_lb ?? null}
            placeholder={unitLabel(unit)}
            className="num min-w-0 flex-1 border-2 border-neutral-700 bg-transparent px-3 py-3 text-lg font-black focus:border-accent focus:outline-none"
          />
          <input type="hidden" name="loggedOn" value={today ?? ''} />
          <button
            type="submit"
            disabled={pending || !today}
            className="btn-primary shrink-0 px-5 text-sm font-black tracking-[0.06em] uppercase"
          >
            {pending ? 'Saving…' : todayEntry ? 'Update' : 'Log'}
          </button>
        </div>
        {state.error && <p className="mt-2 text-[12px] font-bold text-accent">{state.error}</p>}
      </form>

      <WeightChart weights={weights} goalWeightLb={goalWeightLb} />
    </div>
  )
}

function WeightChart({ weights, goalWeightLb }: { weights: BodyWeight[]; goalWeightLb: number | null }) {
  const unit = useUnits()
  if (weights.length < 2) return null

  const data = weights.map((w) => {
    const [, m, d] = w.logged_on.split('-').map(Number)
    return { label: `${m}/${d}`, weight: toDisplayNumber(w.weight_lb, unit) }
  })
  const goal = goalWeightLb === null ? null : toDisplayNumber(goalWeightLb, unit)
  // Keep the goal line on screen even when it's far from the data.
  const values = data.map((p) => p.weight).concat(goal === null ? [] : [goal])
  const pad = unit === 'kg' ? 1 : 2
  const domain = [Math.floor(Math.min(...values) - pad), Math.ceil(Math.max(...values) + pad)]

  return (
    <div className="mt-5 border-t-2 border-neutral-700 pt-3.5">
      <div className="k mb-2.5 text-neutral-500">Trend{goal !== null ? ' · dashed = goal' : ''}</div>
      <div style={{ width: '100%', height: 200 }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 3" stroke="var(--color-neutral-800)" vertical={false} />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: 'var(--color-neutral-800)' }} tickLine={false} minTickGap={16} />
            <YAxis domain={domain} tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--color-ink)',
                border: '2px solid var(--color-neutral-700)',
                borderRadius: 0,
                fontSize: 12,
              }}
              labelStyle={{ color: 'var(--color-neutral-500)' }}
              itemStyle={{ color: 'var(--color-bg)' }}
              cursor={{ stroke: 'var(--color-accent)', strokeWidth: 1, strokeDasharray: '2 2' }}
              formatter={(v) => [`${v} ${unitLabel(unit)}`, 'Weight']}
            />
            {goal !== null && (
              <ReferenceLine y={goal} stroke="var(--color-neutral-500)" strokeDasharray="5 4" strokeWidth={1.5} />
            )}
            <Line
              type="monotone"
              dataKey="weight"
              stroke="var(--color-accent)"
              strokeWidth={2}
              dot={{ r: 3, fill: 'var(--color-accent)' }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
