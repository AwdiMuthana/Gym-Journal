'use client'

import { useEffect, useRef } from 'react'

// requestAnimationFrame loop. Calls `step(dtSeconds)` while `active` and the
// tab is visible; stops otherwise so a locked phone doesn't keep ticking.
export function useGameLoop(step: (dt: number) => void, active: boolean) {
  const stepRef = useRef(step)
  useEffect(() => {
    stepRef.current = step
  })

  useEffect(() => {
    if (!active) return
    let raf = 0
    let last = 0
    function frame(t: number) {
      // Cap dt so a stalled frame doesn't teleport anything.
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0
      last = t
      stepRef.current(dt)
      raf = requestAnimationFrame(frame)
    }
    function start() {
      cancelAnimationFrame(raf)
      last = 0
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }
    function onVisibility() {
      if (document.hidden) cancelAnimationFrame(raf)
      else start()
    }
    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [active])
}

// Small localStorage helpers that never throw.
export function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStore(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

export function readCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}
