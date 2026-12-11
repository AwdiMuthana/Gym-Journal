// Server only: Spotify tokens never reach the browser. Used by the route
// handlers in app/api/spotify.
import { createClient } from '@/lib/supabase/server'

const API = 'https://api.spotify.com/v1'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
export const SPOTIFY_SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing'
export const STATE_COOKIE = 'spotify_oauth_state'

export function spotifyEnv() {
  const clientId = process.env.SPOTIFY_CLIENT_ID
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI
  if (!clientId || !clientSecret || !redirectUri) return null
  return { clientId, clientSecret, redirectUri }
}

type Connection = {
  user_id: string
  display_name: string | null
  access_token: string
  refresh_token: string
  expires_at: string
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number }

// Results the UI cares about. `retryAfter` is in seconds.
export type SpotifyError = 'not_connected' | 'reconnect' | 'premium' | 'rate_limited' | 'idle' | 'failed'
export type SpotifyResult<T> = { ok: true; data: T } | { ok: false; error: SpotifyError; retryAfter?: number }

export async function requestToken(body: Record<string, string>): Promise<TokenResponse | null> {
  const env = spotifyEnv()
  if (!env) return null
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${env.clientId}:${env.clientSecret}`).toString('base64')}`,
    },
    body: new URLSearchParams(body),
    cache: 'no-store',
  })
  if (!res.ok) return null
  return (await res.json()) as TokenResponse
}

export async function getUserAndConnection() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, connection: null }
  const { data } = await supabase
    .from('spotify_connections')
    .select('user_id, display_name, access_token, refresh_token, expires_at')
    .eq('user_id', user.id)
    .maybeSingle()
  return { supabase, user, connection: (data as Connection | null) ?? null }
}

export async function saveTokens(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  tokens: TokenResponse,
  extra: { refresh_token?: string; spotify_user_id?: string; display_name?: string | null } = {}
) {
  const row: Record<string, unknown> = {
    user_id: userId,
    access_token: tokens.access_token,
    expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  }
  // Spotify only sometimes sends a new refresh token; keep the old one otherwise.
  const refresh = tokens.refresh_token ?? extra.refresh_token
  if (refresh) row.refresh_token = refresh
  if (extra.spotify_user_id !== undefined) row.spotify_user_id = extra.spotify_user_id
  if (extra.display_name !== undefined) row.display_name = extra.display_name
  const { error } = await supabase.from('spotify_connections').upsert(row)
  if (error) throw error
}

// Calls the Web API for the signed-in user, refreshing the token when it's
// within 60s of expiring, and once more if Spotify still says 401.
export async function spotifyFetch(path: string, init: RequestInit = {}): Promise<SpotifyResult<Response>> {
  const { supabase, user, connection } = await getUserAndConnection()
  if (!user || !connection || !spotifyEnv()) return { ok: false, error: 'not_connected' }

  let token = connection.access_token

  async function refresh(): Promise<boolean> {
    const t = await requestToken({ grant_type: 'refresh_token', refresh_token: connection!.refresh_token })
    if (!t) return false
    await saveTokens(supabase, user!.id, t, { refresh_token: connection!.refresh_token })
    token = t.access_token
    return true
  }

  if (new Date(connection.expires_at).getTime() - Date.now() < 60_000) {
    if (!(await refresh())) return { ok: false, error: 'reconnect' }
  }

  const call = () =>
    fetch(`${API}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })

  let res = await call()
  if (res.status === 401) {
    if (!(await refresh())) return { ok: false, error: 'reconnect' }
    res = await call()
    if (res.status === 401) return { ok: false, error: 'reconnect' }
  }

  if (res.status === 403) return { ok: false, error: 'premium' }
  if (res.status === 404) return { ok: false, error: 'idle' } // NO_ACTIVE_DEVICE
  if (res.status === 429) {
    return { ok: false, error: 'rate_limited', retryAfter: Number(res.headers.get('Retry-After')) || 5 }
  }
  if (!res.ok) return { ok: false, error: 'failed' }
  return { ok: true, data: res }
}

// JSON body + HTTP status for a failed SpotifyResult.
export function errorBody(r: { error: SpotifyError; retryAfter?: number }) {
  if (r.error === 'not_connected') return { body: { connected: false }, status: 200 }
  if (r.error === 'idle') return { body: { idle: true }, status: 200 }
  const status = r.error === 'rate_limited' ? 429 : r.error === 'reconnect' ? 401 : r.error === 'premium' ? 403 : 502
  return { body: { error: r.error, retryAfter: r.retryAfter }, status }
}
