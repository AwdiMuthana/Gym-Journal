import Link from 'next/link'
import { getBodyWeights, getNutritionGoals, getProfile, getToday } from '@/lib/db'
import { goalForDay } from '@/lib/nutrition'
import { ScreenTitle } from '../../board-ui'
import GoalEditor from './goal-editor'

export default async function GoalPage() {
  const [profile, weights, goals, today] = await Promise.all([getProfile(), getBodyWeights(), getNutritionGoals(), getToday()])
  const current = goalForDay(goals, today)

  return (
    <div>
      <ScreenTitle
        title="Targets"
        action={
          <Link href="/food" className="k shrink-0 text-neutral-500 hover:text-bg">
            ← Food
          </Link>
        }
      />
      <GoalEditor
        profile={profile}
        currentWeightLb={weights.at(-1)?.weight_lb ?? null}
        current={current}
        today={today}
      />
    </div>
  )
}
