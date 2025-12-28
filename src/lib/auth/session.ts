import { authApiFetch } from '@/lib/api/api'
import type { Session } from './types'

// Fetch the current auth session.
export const fetchSession: () => Promise<Session> = () =>
  authApiFetch<Session>('/session', { method: 'GET' })

// Log the user out by invalidating their session on the server.
export const logout: () => Promise<void> = async () => {
  await authApiFetch('/logout', { method: 'POST' })
}