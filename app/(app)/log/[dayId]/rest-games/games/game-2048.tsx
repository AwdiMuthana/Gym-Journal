'use client'

import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { stateKey } from '../keys'
import { readStore, writeStore } from '../use-game-loop'

type Board = number[] // 16 cells, row-major, 0 = empty
type Dir = 'up' | 'down' | 'left' | 'right'
type Saved = { board: Board; score: number }

const KEY = stateKey('2048')

function addTile(board: Board): Board {
  const empty = board.flatMap((v, i) => (v === 0 ? [i] : []))
  if (empty.length === 0) return board
  const next = [...board]
  next[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4
  return next
}

function newGame(): Saved {
  return { board: addTile(addTile(Array(16).fill(0))), score: 0 }
}

function load(): Saved {
  try {
    const s = JSON.parse(readStore(KEY) ?? '') as Saved
    if (Array.isArray(s.board) && s.board.length === 16 && typeof s.score === 'number') return s
  } catch {}
  return newGame()
}

// Slide one line toward index 0, merging equal pairs once.
function slide(line: number[]): { line: number[]; gained: number } {
  const vals = line.filter((v) => v !== 0)
  const out: number[] = []
  let gained = 0
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === vals[i + 1]) {
      out.push(vals[i] * 2)
      gained += vals[i] * 2
      i++
    } else {
      out.push(vals[i])
    }
  }
  while (out.length < 4) out.push(0)
  return { line: out, gained }
}

function lineIndexes(dir: Dir, k: number): number[] {
  // Indexes of line k, ordered from the edge tiles slide toward.
  const idx = [0, 1, 2, 3]
  if (dir === 'left') return idx.map((i) => k * 4 + i)
  if (dir === 'right') return idx.map((i) => k * 4 + 3 - i)
  if (dir === 'up') return idx.map((i) => i * 4 + k)
  return idx.map((i) => (3 - i) * 4 + k)
}

function move(board: Board, dir: Dir): { board: Board; gained: number; moved: boolean } {
  const next = [...board]
  let gained = 0
  for (let k = 0; k < 4; k++) {
    const ids = lineIndexes(dir, k)
    const r = slide(ids.map((i) => board[i]))
    ids.forEach((id, i) => (next[id] = r.line[i]))
    gained += r.gained
  }
  return { board: next, gained, moved: next.some((v, i) => v !== board[i]) }
}

function canMove(board: Board): boolean {
  return (['up', 'down', 'left', 'right'] as Dir[]).some((d) => move(board, d).moved)
}

function tileClass(v: number): string {
  if (v === 0) return 'bg-neutral-900'
  if (v >= 2048) return 'bg-accent text-bg'
  if (v >= 128) return 'bg-accent-700 text-bg'
  if (v >= 16) return 'bg-neutral-500 text-ink'
  return 'bg-neutral-700 text-bg'
}

// Classic 2048. The board is saved so a puzzle carries over to the next rest.
export default function Game2048({ running, onScore }: GameProps) {
  const [game, setGame] = useState<Saved>(load)
  const start = useRef<{ x: number; y: number } | null>(null)

  // Report the carried-over score when the game opens.
  useEffect(() => {
    onScore(game.score)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function apply(dir: Dir) {
    if (!running) return
    const r = move(game.board, dir)
    if (!r.moved) return
    const next = { board: addTile(r.board), score: game.score + r.gained }
    setGame(next)
    writeStore(KEY, JSON.stringify(next))
    onScore(next.score)
  }

  function restart() {
    const g = newGame()
    setGame(g)
    writeStore(KEY, JSON.stringify(g))
    onScore(0)
  }

  function onPointerUp(e: React.PointerEvent) {
    const s = start.current
    start.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    if (Math.abs(dx) > Math.abs(dy)) apply(dx > 0 ? 'right' : 'left')
    else apply(dy > 0 ? 'down' : 'up')
  }

  const stuck = !canMove(game.board)

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-[18px] pb-[max(18px,env(safe-area-inset-bottom))]">
      <div
        className="grid aspect-square w-full max-w-[360px] touch-none grid-cols-4 gap-1.5 border-2 border-neutral-700 p-1.5 select-none"
        onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
        aria-label="2048 board. Swipe to move tiles."
      >
        {game.board.map((v, i) => (
          <div
            key={i}
            className={`num flex items-center justify-center font-black ${tileClass(v)} ${v >= 1000 ? 'text-lg' : v >= 100 ? 'text-xl' : 'text-2xl'}`}
          >
            {v || ''}
          </div>
        ))}
      </div>

      {stuck ? (
        <button type="button" onClick={restart} disabled={!running} className="btn-primary mt-4 w-full max-w-[360px] py-3.5 text-sm font-black uppercase">
          No moves · new game
        </button>
      ) : (
        <div className="mt-4 flex w-full max-w-[360px] items-center justify-between">
          <span className="k text-neutral-500">Swipe the board</span>
          <button type="button" onClick={restart} className="k text-neutral-500 hover:text-bg">
            New game
          </button>
        </div>
      )}
    </div>
  )
}
