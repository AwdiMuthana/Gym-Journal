export type Plan = {
    id: string
    user_id: string
    name: string
    created_at: string
  }
  
  export type Day = {
    id: string
    plan_id: string
    name: string
    position: number
    created_at: string
  }
  
  export type Exercise = {
    id: string
    day_id: string
    name: string
    target_sets: number
    target_reps: string
    position: number
    created_at: string
  }
  
  export type Session = {
    id: string
    user_id: string
    day_id: string | null
    performed_at: string
    created_at: string
  }
  
  export type SetLog = {
    id: string
    session_id: string
    exercise_id: string | null
    exercise_name: string
    set_number: number
    weight: number | null
    reps: number | null
    notes: string | null
    created_at: string
  }
  
  // Aggregated types used in the UI
  export type DayWithExercises = Day & { exercises: Exercise[] }
  export type PlanWithDays = Plan & { days: DayWithExercises[] }
  // Profile
  export type Sex = 'male' | 'female'
  export type Goal = 'lose' | 'maintain' | 'gain'
  export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra'
  export type Experience = 'beginner' | 'intermediate' | 'advanced'

  export type Profile = {
    user_id: string
    display_name: string | null
    sex: Sex | null
    birth_year: number | null
    height_cm: number | null
    goal: Goal | null
    goal_weight_lb: number | null
    pace_pct: number | null
    activity_level: ActivityLevel | null
    experience: Experience | null
    updated_at: string
  }

  // One weigh-in per user per day; weight stored in lb.
  export type BodyWeight = {
    id: string
    logged_on: string
    weight_lb: number
  }

  // Nutrition
  export type NutritionEntry = {
    id: string
    eaten_on: string
    label: string | null
    calories: number
    protein_g: number
    created_at: string
  }

  export type NutritionGoal = {
    id: string
    effective_from: string
    calories: number | null
    protein_g: number | null
    source: 'auto' | 'manual'
  }

  export type RecentMeal = { label: string; calories: number; protein_g: number }
