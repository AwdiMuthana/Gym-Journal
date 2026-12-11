import { NextResponse } from 'next/server'
import { errorBody, spotifyFetch } from '@/lib/spotify'

const ACTIONS = {
  play: { method: 'PUT', path: '/me/player/play' },
  pause: { method: 'PUT', path: '/me/player/pause' },
  next: { method: 'POST', path: '/me/player/next' },
  previous: { method: 'POST', path: '/me/player/previous' },
} as const

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { action?: string } | null
  const action = body?.action
  if (!action || !(action in ACTIONS)) return NextResponse.json({ error: 'bad_action' }, { status: 400 })

  const { method, path } = ACTIONS[action as keyof typeof ACTIONS]
  const r = await spotifyFetch(path, { method })
  if (r.ok) return NextResponse.json({ ok: true })
  const { body: errBody, status } = errorBody(r)
  return NextResponse.json(errBody, { status })
}
