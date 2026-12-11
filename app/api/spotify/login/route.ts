import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SPOTIFY_SCOPES, STATE_COOKIE, spotifyEnv } from '@/lib/spotify'

// Sends the user to Spotify's consent screen with a random state we check on return.
export async function GET(request: Request) {
  const { origin } = new URL(request.url)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${origin}/`)

  const env = spotifyEnv()
  if (!env) return NextResponse.redirect(`${origin}/settings?spotify=unconfigured`)

  const state = crypto.randomUUID()
  const url = new URL('https://accounts.spotify.com/authorize')
  url.search = new URLSearchParams({
    client_id: env.clientId,
    response_type: 'code',
    redirect_uri: env.redirectUri,
    scope: SPOTIFY_SCOPES,
    state,
  }).toString()

  const res = NextResponse.redirect(url)
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/spotify',
    maxAge: 600,
  })
  return res
}
