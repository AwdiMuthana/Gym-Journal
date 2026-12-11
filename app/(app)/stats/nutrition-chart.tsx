'use client'

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export type NutritionPoint = {
  label: string
  calories: number | null
  protein: number | null
  calorieGoal: number | null
  proteinGoal: number | null
}

const AXIS_TICK = { fill: 'var(--color-neutral-500)', fontSize: 10, fontWeight: 800 }

export default function NutritionChart({ data, metric }: { data: NutritionPoint[]; metric: 'calories' | 'protein' }) {
  const valueKey = metric
  const goalKey = metric === 'calories' ? 'calorieGoal' : 'proteinGoal'
  const unit = metric === 'calories' ? 'kcal' : 'g'
  const hasGoal = data.some((p) => p[goalKey] !== null)

  return (
    <div className="mt-3">
      <div className="k mb-2 text-neutral-500">
        {metric === 'calories' ? 'Calories' : 'Protein (g)'}
        {hasGoal ? ' · line = goal' : ''}
      </div>
      <div style={{ width: '100%', height: 180 }}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 3" stroke="var(--color-neutral-800)" vertical={false} />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: 'var(--color-neutral-800)' }} tickLine={false} interval="preserveStartEnd" minTickGap={10} />
            <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--color-ink)',
                border: '2px solid var(--color-neutral-700)',
                borderRadius: 0,
                fontSize: 12,
              }}
              labelStyle={{ color: 'var(--color-neutral-500)' }}
              itemStyle={{ color: 'var(--color-bg)' }}
              cursor={{ fill: 'var(--color-neutral-900)' }}
              formatter={(v, name) => [v === null ? '–' : `${Number(v).toLocaleString()} ${unit}`, name]}
            />
            <Bar dataKey={valueKey} name={metric === 'calories' ? 'Calories' : 'Protein'} fill="var(--color-accent)" maxBarSize={22} />
            {hasGoal && (
              <Line
                type="stepAfter"
                dataKey={goalKey}
                name="Goal"
                stroke="var(--color-bg)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
                dot={false}
                connectNulls={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
