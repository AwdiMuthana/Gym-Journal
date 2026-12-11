import { NextResponse } from 'next/server'
import { getUserAndConnection, spotifyEnv } from '@/lib/spotify'

// For the Settings row: connected or not, and as whom. No player call.
export async function GET() {
  const { connection } = await getUserAndConnection()
  return NextResponse.json({
    configured: spotifyEnv() !== null,
    connected: connection !== null,
    displayName: connection?.display_name ?? null,
  })
}
