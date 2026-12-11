'use client'

import { useState } from 'react'
import type { GameProps } from '../types'
import { useGameLoop } from '../use-game-loop'
import { useUnits } from '@/app/(app)/weight'
import {
  BAR_WEIGHT_KG,
  BAR_WEIGHT_LB,
  PLATE_DENOMINATIONS_KG,
  PLATE_DENOMINATIONS_LB,
  unitLabel,
  type UnitSystem,
} from '@/lib/units'

type Question =
  | { kind: 'total'; plates: number[]; answer: number }
  | { kind: 'load'; target: number; answer: number }

function randomPlates(denoms: number[]): number[] {
  // 1-4 plates per side, heaviest first like a real bar.
  const n = 1 + Math.floor(Math.random() * 4)
  const plates = Array.from({ length: n }, () => denoms[Math.floor(Math.random() * denoms.length)])
  return plates.sort((a, b) => b - a)
}

function makeQuestion(round: number, denoms: number[], bar: number): Question {
  const plates = randomPlates(denoms)
  const answer = bar + 2 * plates.reduce((s, p) => s + p, 0)
  return round % 2 === 0 ? { kind: 'total', plates, answer } : { kind: 'load', target: answer, answer }
}

function timeLimit(score: number) {
  return Math.max(4, 12 - score * 0.6)
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '')
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']

// Remount when the unit setting loads so questions use the right plates.
export default function PlateMath(props: GameProps) {
  const unit = useUnits()
  return <PlateMathGame key={unit} unit={unit} {...props} />
}

function PlateMathGame({ running, onScore, unit }: GameProps & { unit: UnitSystem }) {
  const denoms = unit === 'kg' ? PLATE_DENOMINATIONS_KG : PLATE_DENOMINATIONS_LB
  const bar = unit === 'kg' ? BAR_WEIGHT_KG : BAR_WEIGHT_LB

  const [score, setScore] = useState(0)
  const [round, setRound] = useState(0)
  const [q, setQ] = useState<Question>(() => makeQuestion(0, denoms, bar))
  const [typed, setTyped] = useState('')
  const [loaded, setLoaded] = useState<number[]>([])
  const [left, setLeft] = useState(() => timeLimit(0))
  const [reveal, setReveal] = useState<string | null>(null)

  function next(newScore: number) {
    const r = round + 1
    setRound(r)
    setQ(makeQuestion(r, denoms, bar))
    setTyped('')
    setLoaded([])
    setLeft(timeLimit(newScore))
  }

  function right() {
    const s = score + 1
    setScore(s)
    onScore(s)
    next(s)
  }

  function wrong(msg: string) {
    setScore(0)
    onScore(0)
    setReveal(msg)
  }

  useGameLoop((dt) => {
    if (reveal) return
    const t = left - dt
    if (t <= 0) {
      setLeft(0)
      wrong(`Time. It was ${fmt(q.answer)} ${unitLabel(unit)}.`)
    } else {
      setLeft(t)
    }
  }, running && !reveal)

  function pressKey(k: string) {
    if (!running || reveal || q.kind !== 'total') return
    const v = k === '⌫' ? typed.slice(0, -1) : (typed + k).slice(0, 6)
    setTyped(v)
  }

  function submitTotal() {
    if (!running || reveal || q.kind !== 'total' || typed === '') return
    if (Math.abs(Number(typed) - q.answer) < 0.01) right()
    else wrong(`It was ${fmt(q.answer)} ${unitLabel(unit)}.`)
  }

  function addPlate(p: number) {
    if (!running || reveal || q.kind !== 'load') return
    const next = [...loaded, p].sort((a, b) => b - a)
    const total = bar + 2 * next.reduce((s, x) => s + x, 0)
    setLoaded(next)
    if (Math.abs(total - q.target) < 0.01) right()
    else if (total > q.target) wrong(`Over. ${fmt(total)} > ${fmt(q.target)} ${unitLabel(unit)}.`)
  }

  const loadedTotal = bar + 2 * loaded.reduce((s, x) => s + x, 0)
  const pct = (left / timeLimit(score)) * 100

  return (
    <div className="flex min-h-0 flex-1 flex-col px-[18px] pt-3 pb-[max(18px,env(safe-area-inset-bottom))]">
      <div className="h-1.5 bg-neutral-800">
        <div className="h-full bg-accent" style={{ width: `${Math.max(0, pct)}%` }} />
      </div>

      <div className="flex flex-1 flex-col justify-center py-4">
        {q.kind === 'total' ? (
          <>
            <div className="k text-neutral-500">What&apos;s on the bar?</div>
            <p className="mt-2 text-[22px] leading-tight font-black uppercase">
              {fmt(bar)} bar + 2 × ({q.plates.map(fmt).join(' + ')})
            </p>
            <div className="num mt-3 min-h-[52px] border-b-2 border-neutral-700 text-[44px] leading-none font-black">
              {typed || <span className="text-neutral-800">0</span>}
              <span className="k ml-2 text-neutral-500">{unitLabel(unit)}</span>
            </div>
          </>
        ) : (
          <>
            <div className="k text-neutral-500">Load it · per side</div>
            <p className="num mt-2 text-[44px] leading-none font-black">
              {fmt(q.target)} <span className="k text-neutral-500">{unitLabel(unit)}</span>
            </p>
            <p className="k mt-3 text-neutral-500">
              {fmt(bar)} bar{loaded.length ? ` + 2 × (${loaded.map(fmt).join(' + ')})` : ''} = <span className="num text-bg">{fmt(loadedTotal)}</span>
            </p>
          </>
        )}
      </div>

      {reveal ? (
        <div className="border-2 border-accent p-4">
          <p className="text-sm font-black uppercase">{reveal}</p>
          <button
            type="button"
            disabled={!running}
            onClick={() => {
              setReveal(null)
              next(0)
            }}
            className="btn-primary mt-3 block w-full px-4 py-3 text-left text-sm font-black uppercase"
          >
            Go again →
          </button>
        </div>
      ) : q.kind === 'total' ? (
        <div className="grid grid-cols-3 gap-1.5">
          {KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => pressKey(k)}
              className="btn-outline num py-3.5 text-xl font-black"
              aria-label={k === '⌫' ? 'Delete' : k}
            >
              {k}
            </button>
          ))}
          <button type="button" onClick={submitTotal} className="btn-primary col-span-3 py-3.5 text-sm font-black tracking-wide uppercase">
            Enter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {denoms.map((p) => (
            <button key={p} type="button" onClick={() => addPlate(p)} className="btn-outline num py-4 text-xl font-black">
              {fmt(p)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setLoaded([])}
            className="col-span-3 border-2 border-neutral-700 py-3 text-xs font-black tracking-wide text-neutral-500 uppercase"
          >
            Clear plates
          </button>
        </div>
      )}
    </div>
  )
}
