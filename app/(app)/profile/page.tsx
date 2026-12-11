import { getBodyWeights, getProfile } from '@/lib/db'
import { ScreenTitle } from '../board-ui'
import WeightLog from './weight-log'
import ProfileForm from './profile-form'

export default async function ProfilePage() {
  const [profile, weights] = await Promise.all([getProfile(), getBodyWeights()])

  return (
    <div>
      <ScreenTitle title="Profile" meta={profile?.display_name ?? undefined} />

      <div className="md:grid md:grid-cols-2 md:gap-10">
        <section className="pt-[18px]">
          <WeightLog weights={weights} goalWeightLb={profile?.goal_weight_lb ?? null} />
        </section>

        <section className="mt-6 border-t-2 border-neutral-700 pt-3.5 md:mt-[18px] md:border-t-0 md:pt-0">
          <ProfileForm profile={profile} />
        </section>
      </div>
    </div>
  )
}
