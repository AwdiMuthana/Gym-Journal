import { NextResponse } from 'next/server'
import { errorBody, spotifyFetch } from '@/lib/spotify'

type Image = { url: string; width?: number }
type Item = {
  name: string
  artists?: { name: string }[]
  album?: { images?: Image[] }
  images?: Image[]
  show?: { name: string }
  external_urls?: { spotify?: string }
}

export async function GET() {
  const r = await spotifyFetch('/me/player?additional_types=episode')
  if (!r.ok) {
    const { body, status } = errorBody(r)
    return NextResponse.json(body, { status })
  }
  // 204 = nothing playing.
  if (r.data.status === 204) return NextResponse.json({ idle: true })
  const data = (await r.data.json()) as { is_playing: boolean; item: Item | null }
  if (!data.item) return NextResponse.json({ idle: true })

  const item = data.item
  const images = item.album?.images ?? item.images ?? []
  // Smallest image that's still at least 64px.
  const art = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find((i) => (i.width ?? 0) >= 64) ?? images[0]
  return NextResponse.json({
    isPlaying: data.is_playing,
    title: item.name,
    artist: item.artists?.map((a) => a.name).join(', ') ?? item.show?.name ?? '',
    artUrl: art?.url ?? null,
    trackUrl: item.external_urls?.spotify ?? null,
  })
}
