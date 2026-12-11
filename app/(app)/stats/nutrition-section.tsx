import { getNutritionEntries, getNutritionGoals, getToday } from '@/lib/db'
import { addDays, shortDay } from '@/lib/dates'
import { averages, dailyTotals, goalForDay, hitRates } from '@/lib/nutrition'
import NutritionChart, { type NutritionPoint } from './nutrition-chart'

const DAYS = 14

// "Nutrition · last 14 days". Renders nothing when there's no food logged.
export default async function NutritionSection() {
  const today = await getToday()
  const from = addDays(today, -(DAYS - 1))
  const [entries, goals] = await Promise.all([getNutritionEntries(from, today), getNutritionGoals()])
  if (entries.length === 0) return null

  const totals = dailyTotals(entries)
  const byDay = new Map(totals.map((t) => [t.day, t]))
  const points: NutritionPoint[] = Array.from({ length: DAYS }, (_, i) => {
    const day = addDays(from, i)
    const t = byDay.get(day)
    const g = goalForDay(goals, day)
    return {
      label: shortDay(day),
      // Empty days stay empty, not zero.
      calories: t ? t.calories : null,
      protein: t ? Math.round(t.protein) : null,
      calorieGoal: g?.calories ?? null,
      proteinGoal: g?.protein_g ?? null,
    }
  })

  const avg = averages(totals)!
  const rates = hitRates(totals, goals)

  return (
    <section className="mt-8 border-t-2 border-neutral-700 pt-3.5">
      <div className="k text-neutral-500">Nutrition · last {DAYS} days</div>

      <div className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <div className="k text-neutral-500">Avg calories</div>
          <div className="num mt-1 text-[34px] leading-none font-black tracking-[-0.04em]">{avg.calories.toLocaleString()}</div>
        </div>
        <div>
          <div className="k text-neutral-500">Avg protein</div>
          <div className="num mt-1 text-[34px] leading-none font-black tracking-[-0.04em]">
            {avg.protein}
            <span className="k ml-1 text-neutral-500">g</span>
          </div>
        </div>
      </div>
      <div className="k mt-2 text-neutral-500">
        Averages over the {totals.length} day{totals.length === 1 ? '' : 's'} you logged
      </div>

      {(rates.proteinDays > 0 || rates.caloriesDays > 0) && (
        <div className="mt-3 space-y-1">
          {rates.proteinDays > 0 && (
            <p className="text-sm font-extrabold uppercase">
              Protein goal hit <span className="num text-accent">{rates.proteinHit}</span> of {rates.proteinDays} days
            </p>
          )}
          {rates.caloriesDays > 0 && (
            <p className="text-sm font-extrabold uppercase">
              Calories within ±10% on <span className="num text-accent">{rates.caloriesHit}</span> of {rates.caloriesDays} days
            </p>
          )}
        </div>
      )}

      <div className="mt-4 md:grid md:grid-cols-2 md:gap-10">
        <NutritionChart data={points} metric="calories" />
        <NutritionChart data={points} metric="protein" />
      </div>
    </section>
  )
}
