import Link from 'next/link'
import { getNutritionEntries, getNutritionGoals, getRecentMeals, getToday } from '@/lib/db'
import { addDays, isDay } from '@/lib/dates'
import { goalForDay } from '@/lib/nutrition'
import { ScreenTitle } from '../board-ui'
import { AddFoodForm, EntryList, RecentChips } from './food-ui'

function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today'
  if (day === addDays(today, -1)) return 'Yesterday'
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function Meter({ label, value, goal, unit }: { label: string; value: number; goal: number | null; unit: string }) {
  const pct = goal ? Math.min(100, (value / goal) * 100) : 0
  return (
    <div>
      <div className="k text-neutral-500">{label}</div>
      <div className="num mt-1.5 text-[52px] leading-[0.85] font-black tracking-[-0.05em]">
        {Math.round(value).toLocaleString()}
        <span className="k ml-1.5 tracking-[0.14em] text-neutral-500">{unit}</span>
      </div>
      {goal ? (
        <>
          <div className="mt-3 h-3 border-2 border-neutral-700">
            <div className={`h-full ${value > goal ? 'bg-bg' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
          </div>
          <div className="k mt-1.5 text-neutral-500">
            of {goal.toLocaleString()} {unit} · {value >= goal ? `${Math.round(value - goal).toLocaleString()} over` : `${Math.round(goal - value).toLocaleString()} left`}
          </div>
        </>
      ) : null}
    </div>
  )
}

export default async function FoodPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const sp = await searchParams
  const today = await getToday()
  const day = isDay(sp.d) && sp.d <= today ? sp.d : today

  const [entries, goals, recent] = await Promise.all([getNutritionEntries(day, day), getNutritionGoals(), getRecentMeals()])
  const goal = goalForDay(goals, day)
  const calories = entries.reduce((s, e) => s + e.calories, 0)
  const protein = entries.reduce((s, e) => s + e.protein_g, 0)
  const hasGoal = !!(goal?.calories || goal?.protein_g)

  return (
    <div>
      <ScreenTitle
        title="Food"
        action={
          <Link href="/food/goal" className="k shrink-0 text-neutral-500 hover:text-bg">
            {hasGoal ? 'Targets →' : 'Set targets →'}
          </Link>
        }
      />

      <div className="flex items-center justify-between border-b-2 border-neutral-700 py-3">
        <Link href={`/food?d=${addDays(day, -1)}`} aria-label="Previous day" className="k px-2 py-1 text-neutral-500 hover:text-bg">
          ←
        </Link>
        <span className="k">{dayLabel(day, today)}</span>
        {day < today ? (
          <Link href={day === addDays(today, -1) ? '/food' : `/food?d=${addDays(day, 1)}`} aria-label="Next day" className="k px-2 py-1 text-neutral-500 hover:text-bg">
            →
          </Link>
        ) : (
          <span className="k px-2 py-1 text-neutral-800" aria-hidden="true">→</span>
        )}
      </div>

      <div className="md:grid md:grid-cols-2 md:gap-10">
        <div>
          <div className="grid grid-cols-2 gap-4 pt-[18px]">
            <Meter label="Calories" value={calories} goal={goal?.calories ?? null} unit="kcal" />
            <Meter label="Protein" value={protein} goal={goal?.protein_g ?? null} unit="g" />
          </div>

          <div className="mt-6 border-t-2 border-neutral-700 pt-3.5">
            <AddFoodForm day={day} />
            <RecentChips day={day} meals={recent} />
          </div>
        </div>

        <div className="mt-6 border-t-2 border-neutral-700 pt-3.5 md:mt-[18px] md:border-t-0 md:pt-0">
          <EntryList entries={entries} />
        </div>
      </div>
    </div>
  )
}
