'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export const SPOTIFY_CHANGED_EVENT = 'gym-journal:spotify-changed'
const POLL_MS = 5000

type Track = { isPlaying: boolean; title: string; artist: string; artUrl: string | null; trackUrl: string | null }
type View =
  | { kind: 'hidden' }
  | { kind: 'idle' }
  | { kind: 'reconnect' }
  | { kind: 'track'; track: Track }

type PlayerJson = Partial<Track> & { connected?: boolean; idle?: boolean; error?: string; retryAfter?: number }

// Slim "now playing" bar. Controls whatever device Spotify is already playing
// on; it never plays audio itself. Renders nothing unless Spotify is connected.
export default function SpotifyPlayer() {
  const [view, setView] = useState<View>({ kind: 'hidden' })
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const backoffUntil = useRef(0)
  const connected = useRef(true)

  const load = useCallback(async () => {
    if (Date.now() < backoffUntil.current) return
    try {
      const res = await fetch('/api/spotify/player', { cache: 'no-store' })
      const json = (await res.json()) as PlayerJson
      if (res.status === 429) {
        backoffUntil.current = Date.now() + (json.retryAfter ?? 5) * 1000
        return
      }
      if (json.connected === false) {
        connected.current = false
        setView({ kind: 'hidden' })
      } else if (json.idle) {
        setView({ kind: 'idle' })
      } else if (json.error === 'reconnect') {
        setView({ kind: 'reconnect' })
      } else if (json.title) {
        setView({ kind: 'track', track: json as Track })
      }
    } catch {
      // Offline or server hiccup: keep what's on screen.
    }
  }, [])

  // Poll while the tab is visible; stop when hidden or not connected.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let cancelled = false
    async function tick() {
      await load()
      schedule()
    }
    function schedule() {
      clearTimeout(timer)
      if (cancelled || document.hidden || !connected.current) return
      timer = setTimeout(tick, Math.max(POLL_MS, backoffUntil.current - Date.now()))
    }
    function onVisibility() {
      if (!document.hidden) tick()
      else clearTimeout(timer)
    }
    function onChanged() {
      connected.current = true
      tick()
    }
    tick()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener(SPOTIFY_CHANGED_EVENT, onChanged)
    return () => {
      cancelled = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener(SPOTIFY_CHANGED_EVENT, onChanged)
    }
  }, [load])

  async function control(action: 'play' | 'pause' | 'next' | 'previous') {
    if (busy) return
    const before = view
    // Flip play/pause right away; roll back if Spotify says no.
    if (view.kind === 'track' && (action === 'play' || action === 'pause')) {
      setView({ kind: 'track', track: { ...view.track, isPlaying: action === 'play' } })
    }
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch('/api/spotify/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const json = (await res.json()) as PlayerJson & { ok?: boolean }
      if (!json.ok) {
        setView(before)
        if (res.status === 403) setNotice('Spotify Premium is needed for controls')
        else if (res.status === 429) backoffUntil.current = Date.now() + (json.retryAfter ?? 5) * 1000
        else if (json.idle) setView({ kind: 'idle' })
        else if (json.error === 'reconnect') setView({ kind: 'reconnect' })
      }
    } catch {
      setView(before)
    } finally {
      setBusy(false)
      // Give Spotify a moment to switch tracks before asking what's playing.
      setTimeout(load, action === 'next' || action === 'previous' ? 600 : 250)
    }
  }

  if (view.kind === 'hidden') return null

  return (
    <div className="fixed inset-x-0 bottom-[max(76px,calc(46px+env(safe-area-inset-bottom)))] z-20 border-t-2 border-neutral-700 bg-ink md:inset-x-auto md:right-5 md:bottom-5 md:w-[360px] md:border-2">
      <div className="flex items-center gap-3 px-[18px] py-2 md:px-3">
        {view.kind === 'track' && view.track.artUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={view.track.artUrl} alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-cover" />
        ) : (
          <span className="h-10 w-10 shrink-0 bg-neutral-900" aria-hidden="true" />
        )}

        <div className="min-w-0 flex-1">
          {view.kind === 'track' ? (
            <>
              {view.track.trackUrl ? (
                <a
                  href={view.track.trackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-sm font-extrabold hover:text-accent"
                >
                  {view.track.title}
                </a>
              ) : (
                <span className="block truncate text-sm font-extrabold">{view.track.title}</span>
              )}
              <span className="k block truncate text-neutral-500">
                {notice ?? view.track.artist} · Spotify
              </span>
            </>
          ) : view.kind === 'idle' ? (
            <>
              <span className="block truncate text-sm font-extrabold">Nothing playing</span>
              <span className="k block truncate text-neutral-500">Start Spotify on your phone · Spotify</span>
            </>
          ) : (
            <a href="/api/spotify/login" className="block truncate text-sm font-extrabold text-accent">
              Reconnect Spotify →
            </a>
          )}
        </div>

        {view.kind === 'track' && (
          <div className="flex shrink-0 items-center">
            <button type="button" onClick={() => control('previous')} aria-label="Previous" className="px-2 py-2 text-neutral-500 hover:text-bg">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
            </button>
            <button
              type="button"
              onClick={() => control(view.track.isPlaying ? 'pause' : 'play')}
              aria-label={view.track.isPlaying ? 'Pause' : 'Play'}
              className="flex h-9 w-9 items-center justify-center bg-bg text-ink"
            >
              {view.track.isPlaying ? (
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4"><path d="M7 5v14l12-7z" /></svg>
              )}
            </button>
            <button type="button" onClick={() => control('next')} aria-label="Next" className="px-2 py-2 text-neutral-500 hover:text-bg">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4"><path d="M16 5h2v14h-2zM4 5v14l11-7z" /></svg>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
