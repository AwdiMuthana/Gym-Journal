import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { STATE_COOKIE, requestToken, saveTokens, spotifyEnv } from '@/lib/spotify'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const back = (status: string) => {
    const res = NextResponse.redirect(`${origin}/settings?spotify=${status}`)
    res.cookies.delete({ name: STATE_COOKIE, path: '/api/spotify' })
    return res
  }

  const env = spotifyEnv()
  if (!env) return back('unconfigured')
  if (searchParams.get('error')) return back('denied')

  const state = searchParams.get('state')
  const code = searchParams.get('code')
  const expected = request.cookies.get(STATE_COOKIE)?.value
  if (!code || !state || !expected || state !== expected) return back('error')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${origin}/`)

  const tokens = await requestToken({ grant_type: 'authorization_code', code, redirect_uri: env.redirectUri })
  if (!tokens?.refresh_token) return back('error')

  // Name for the "Connected as ___" row.
  const me = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    cache: 'no-store',
  })
  const profile = me.ok ? ((await me.json()) as { id?: string; display_name?: string | null }) : {}

  try {
    await saveTokens(supabase, user.id, tokens, {
      spotify_user_id: profile.id ?? undefined,
      display_name: profile.display_name ?? profile.id ?? null,
    })
  } catch {
    return back('error')
  }
  return back('connected')
}
