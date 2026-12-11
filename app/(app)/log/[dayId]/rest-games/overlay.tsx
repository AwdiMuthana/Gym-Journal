'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GAMES } from './index'
import { LAST_GAME_KEY, bestKey } from './keys'
import { readStore, writeStore } from './use-game-loop'

function fmtClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function readBest(id: string): number {
  return Number(readStore(bestKey(id))) || 0
}

// Full-screen game shell for the rest timer. The countdown comes from the
// session's own rest clock, so there's only ever one timer.
export default function RestGameOverlay({
  restUntil,
  now,
  onExtend,
  onClose,
}: {
  restUntil: number | null
  now: number
  onExtend: () => void
  onClose: () => void
}) {
  const [gameId, setGameId] = useState<string | null>(() => {
    const last = readStore(LAST_GAME_KEY)
    return GAMES.some((g) => g.id === last) ? last : null
  })
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(() => (gameId ? readBest(gameId) : 0))

  const remainingSec = restUntil ? Math.ceil(Math.max(0, restUntil - now) / 1000) : 0
  const ended = remainingSec === 0
  const game = GAMES.find((g) => g.id === gameId) ?? null

  // Buzz once when the rest runs out.
  const wasEnded = useRef(ended)
  useEffect(() => {
    if (ended && !wasEnded.current && 'vibrate' in navigator) navigator.vibrate(200)
    wasEnded.current = ended
  }, [ended])

  // Lock page scroll behind the overlay.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  function pick(id: string) {
    writeStore(LAST_GAME_KEY, id)
    setGameId(id)
    setScore(0)
    setBest(readBest(id))
  }

  function handleScore(n: number) {
    setScore(n)
    if (gameId && n > best) {
      setBest(n)
      writeStore(bestKey(gameId), String(n))
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-ink text-bg" role="dialog" aria-modal="true" aria-label="Rest game">
      <div className="flex items-center gap-2 border-b-2 border-neutral-700 px-[18px] pt-[max(12px,env(safe-area-inset-top))] pb-3">
        <span className={`num text-[28px] leading-none font-black tracking-[-0.03em] ${ended ? 'text-accent' : ''}`}>
          {fmtClock(remainingSec)}
        </span>
        <span className="flex-1" />
        <button type="button" onClick={onExtend} className="border-2 border-neutral-700 px-3 py-2 text-xs font-black tracking-wide uppercase">
          +30s
        </button>
        <button type="button" onClick={onClose} className="bg-bg px-3 py-2 text-xs font-black tracking-wide text-ink uppercase">
          Exit
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {game ? (
          <>
            {/* Own row with a real button, so it never gets squeezed out on a narrow phone. */}
            <div className="flex items-center justify-between gap-3 border-b border-neutral-800 px-[18px] py-2.5">
              <span className="min-w-0 truncate text-base font-black tracking-[-0.01em] uppercase">{game.name}</span>
              <button
                type="button"
                onClick={() => setGameId(null)}
                className="btn-outline shrink-0 px-3 py-2 text-[11px] font-extrabold tracking-wide text-bg uppercase"
              >
                Switch game
              </button>
            </div>
            <div className="k flex justify-between px-[18px] pt-3 text-neutral-500">
              <span>
                Score <span className="num text-bg">{score}</span>
              </span>
              <span>
                Best <span className="num text-bg">{best}</span>
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">
              <game.Component key={game.id} running={!ended} onScore={handleScore} />
            </div>
          </>
        ) : (
          <div className="overflow-y-auto px-[18px] pt-4 pb-8">
            <div className="k text-neutral-500">Pick a game</div>
            <div className="mt-3 grid gap-2">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => pick(g.id)}
                  className="btn-outline px-4 py-4 text-left"
                >
                  <span className="block text-lg font-black tracking-[-0.01em] uppercase">{g.name}</span>
                  <span className="mt-1 block text-[13px] text-neutral-500">{g.blurb}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {ended && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/85 px-[18px]">
            <div className="w-full max-w-[360px] border-2 border-accent bg-ink p-5">
              <div className="k text-accent">Rest&apos;s over</div>
              {game && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <div className="k text-neutral-500">Score</div>
                    <div className="num text-[44px] leading-none font-black">{score}</div>
                  </div>
                  <div>
                    <div className="k text-neutral-500">Best</div>
                    <div className="num text-[44px] leading-none font-black">{best}</div>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onClose}
                className="btn-primary mt-5 block w-full px-4 py-4 text-left text-[15px] font-black tracking-[0.02em] uppercase"
              >
                Back to lifting →
              </button>
              <button
                type="button"
                onClick={onExtend}
                className="btn-outline mt-2 block w-full px-4 py-3 text-left text-xs font-extrabold tracking-[0.06em] text-bg uppercase"
              >
                +30s, keep playing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
