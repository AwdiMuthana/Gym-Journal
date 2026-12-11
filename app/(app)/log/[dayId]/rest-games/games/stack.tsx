'use client'

import { useEffect, useRef } from 'react'
import type { GameProps } from '../types'
import { readCssVar, useGameLoop } from '../use-game-loop'

const BLOCK_H = 22

type Block = { x: number; w: number }
type State = {
  blocks: Block[]
  cur: Block & { dir: 1 | -1 }
  speed: number
  cam: number
  over: boolean
}

// Tap to drop the sliding block; whatever hangs over gets sliced off.
export default function Stack({ running, onScore }: GameProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const size = useRef({ w: 0, h: 0 })
  const colors = useRef({ ink: '#201e1d', bg: '#f3f2f2', muted: '#605d5d', accent: '#ec3013' })
  const game = useRef<State | null>(null)

  function fresh(w: number): State {
    const bw = Math.round(w * 0.6)
    return {
      blocks: [{ x: (w - bw) / 2, w: bw }],
      cur: { x: 0, w: bw, dir: 1 },
      speed: w * 0.45,
      cam: 0,
      over: false,
    }
  }

  function draw() {
    const canvas = canvasRef.current
    const g = game.current
    if (!canvas || !g) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { w, h } = size.current
    const c = colors.current
    ctx.fillStyle = c.ink
    ctx.fillRect(0, 0, w, h)
    g.blocks.forEach((b, i) => {
      const y = h - (i + 1) * BLOCK_H + g.cam
      if (y > h || y < -BLOCK_H) return
      ctx.fillStyle = i === g.blocks.length - 1 ? c.bg : c.muted
      ctx.fillRect(b.x, y + 1, b.w, BLOCK_H - 2)
    })
    if (!g.over) {
      ctx.fillStyle = c.accent
      ctx.fillRect(g.cur.x, h - (g.blocks.length + 1) * BLOCK_H + g.cam + 1, g.cur.w, BLOCK_H - 2)
    } else {
      ctx.fillStyle = c.bg
      ctx.font = '900 14px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('MISSED · TAP TO GO AGAIN', w / 2, h * 0.3)
    }
  }

  // Size the canvas to its box, scaled for sharp lines on high-DPI screens.
  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    colors.current = {
      ink: readCssVar('--color-ink', '#201e1d'),
      bg: readCssVar('--color-bg', '#f3f2f2'),
      muted: readCssVar('--color-neutral-700', '#605d5d'),
      accent: readCssVar('--color-accent', '#ec3013'),
    }
    const ro = new ResizeObserver(() => {
      const { width, height } = wrap.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
      size.current = { w: width, h: height }
      if (!game.current) game.current = fresh(width)
      draw()
    })
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  useGameLoop((dt) => {
    const g = game.current
    if (!g) return
    const { w, h } = size.current
    if (!g.over) {
      g.cur.x += g.cur.dir * g.speed * dt
      if (g.cur.x <= 0) {
        g.cur.x = 0
        g.cur.dir = 1
      } else if (g.cur.x + g.cur.w >= w) {
        g.cur.x = w - g.cur.w
        g.cur.dir = -1
      }
    }
    // Pan up as the tower grows.
    const target = Math.max(0, (g.blocks.length + 1) * BLOCK_H - h * 0.6)
    g.cam += (target - g.cam) * Math.min(1, dt * 8)
    draw()
  }, running)

  function drop() {
    const g = game.current
    if (!running || !g) return
    const { w } = size.current
    if (g.over) {
      game.current = fresh(w)
      onScore(0)
      draw()
      return
    }
    const top = g.blocks[g.blocks.length - 1]
    let left = Math.max(g.cur.x, top.x)
    let width = Math.min(g.cur.x + g.cur.w, top.x + top.w) - left
    if (width <= 0) {
      g.over = true
      draw()
      return
    }
    // Near-perfect drops snap so a good tap doesn't lose a sliver.
    if (Math.abs(g.cur.x - top.x) < 3) {
      left = top.x
      width = top.w
    }
    g.blocks.push({ x: left, w: width })
    onScore(g.blocks.length - 1)
    const fromLeft = g.blocks.length % 2 === 0
    g.cur = { x: fromLeft ? 0 : w - width, w: width, dir: fromLeft ? 1 : -1 }
    g.speed *= 1.04
  }

  return (
    <div ref={wrapRef} className="relative min-h-0 flex-1 touch-none select-none" onPointerDown={drop}>
      <canvas ref={canvasRef} className="absolute inset-0 block" aria-label="Stack game. Tap to drop the block." />
    </div>
  )
}
