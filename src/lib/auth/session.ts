import { apiFetch } from '@/lib/api'
import type { Session } from './types'

// Retrieves current session.
export async function fetchSession () {
  return apiFetch<Session>('/auth/session', {
    method: 'GET'
  })
}

// Unauthenticates the user.
export async function logout () {
  await apiFetch('/auth/logout', { method: 'POST' })
}
