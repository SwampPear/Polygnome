import { cookies } from 'next/headers'
import type { Session } from './types'

const API_BASE_URL = process.env.POLYGNOMIC_API_BASE_URL

// Server-side session fetch (first-class function form)
export const getSessionServer: () => Promise<Session | null> = async () => {
  if (!API_BASE_URL) throw new Error('POLYGNOMIC_API_BASE_URL is not set')

  const cookieHeader = cookies().toString()

  const res = await fetch(`${API_BASE_URL}/auth/session`, {
    method: 'GET',
    headers: { Cookie: cookieHeader },
    cache: 'no-store'
  })

  if (res.status === 401) return null
  if (!res.ok) return null

  return (await res.json()) as Session
}
