'use client'

import { useEffect, useState } from 'react'
import { SPOTIFY_CHANGED_EVENT } from '../spotify-player'

type Status = { configured: boolean; connected: boolean; displayName: string | null }

export default function SpotifyRow() {
  const [status, setStatus] = useState<Status | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/spotify/status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((s: Status) => {
        if (!cancelled) setStatus(s)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  async function disconnect() {
    setBusy(true)
    try {
      const res = await fetch('/api/spotify/disconnect', { method: 'POST' })
      if (res.ok) {
        setStatus((s) => (s ? { ...s, connected: false, displayName: null } : s))
        window.dispatchEvent(new Event(SPOTIFY_CHANGED_EVENT))
      }
    } finally {
      setBusy(false)
    }
  }

  // Hide entirely until we know, and when the server has no Spotify keys.
  if (!status || !status.configured) return null

  return (
    <div className="space-y-3 border-2 border-neutral-700 p-4">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-500">Spotify</p>
      {status.connected ? (
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-sm font-extrabold">Connected as {status.displayName ?? 'you'}</span>
          <button
            type="button"
            onClick={disconnect}
            disabled={busy}
            className="btn-outline shrink-0 px-3 py-2 text-[11px] font-extrabold tracking-wide text-bg uppercase"
          >
            Disconnect
          </button>
        </div>
      ) : (
        <a
          href="/api/spotify/login"
          className="btn-outline flex items-center justify-between px-4 py-3 text-xs font-extrabold tracking-[0.06em] text-bg uppercase"
        >
          <span>Connect Spotify</span>
          <span aria-hidden="true">→</span>
        </a>
      )}
      <p className="text-[11px] text-neutral-500">
        Shows what&apos;s playing and lets you skip or pause. Controls need Spotify Premium.
      </p>
    </div>
  )
}
