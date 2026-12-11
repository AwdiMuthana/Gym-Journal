'use client'

import { useState } from 'react'
import type { GameProps } from '../types'
import { EXERCISE_DB, MUSCLE_GROUPS, type ExerciseDbEntry } from '@/lib/exercises'

type Round = { exercise: ExerciseDbEntry; choices: string[] }

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function makeRound(): Round {
  const exercise = pickOne(EXERCISE_DB)
  const others = shuffle(MUSCLE_GROUPS.filter((m) => m !== exercise.muscle)).slice(0, 3)
  return { exercise, choices: shuffle([exercise.muscle, ...others]) }
}

// Name the main muscle for an exercise. Score is the current streak.
export default function MuscleMatch({ running, onScore }: GameProps) {
  const [round, setRound] = useState<Round>(makeRound)
  const [streak, setStreak] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)

  function choose(m: string) {
    if (!running || picked) return
    setPicked(m)
    const s = m === round.exercise.muscle ? streak + 1 : 0
    setStreak(s)
    onScore(s)
  }

  function next() {
    setPicked(null)
    setRound(makeRound())
  }

  const correct = picked === round.exercise.muscle

  return (
    <div className="flex min-h-0 flex-1 flex-col px-[18px] pt-3 pb-[max(18px,env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col justify-center py-4">
        <div className="k text-neutral-500">Main muscle?</div>
        <p className="mt-2 text-[30px] leading-[1] font-black tracking-[-0.02em] uppercase">{round.exercise.name}</p>
        <p className="k mt-2 text-neutral-500">{round.exercise.equipment}</p>
        {picked && (
          <p className={`mt-4 text-sm font-black uppercase ${correct ? 'text-accent' : ''}`}>
            {correct ? `Yes · streak ${streak}` : `No · it's ${round.exercise.muscle}`}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {round.choices.map((m) => {
          const isAnswer = picked && m === round.exercise.muscle
          const isWrongPick = picked === m && !correct
          return (
            <button
              key={m}
              type="button"
              onClick={() => choose(m)}
              className={`border-2 px-3 py-4 text-left text-sm font-black uppercase ${
                isAnswer ? 'border-accent bg-accent text-bg' : isWrongPick ? 'border-bg text-neutral-500 line-through' : 'border-neutral-700'
              }`}
            >
              {m}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        onClick={next}
        disabled={!picked || !running}
        className="btn-primary mt-2 py-3.5 text-sm font-black tracking-wide uppercase"
      >
        Next →
      </button>
    </div>
  )
}
