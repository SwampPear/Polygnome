'use client'

import { logout as apiLogout, fetchSession } from '@/lib/auth/session'
import type { Session } from '@/lib/auth/types'
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

type AuthStatus = 'loading' | 'authed' | 'guest'

type AuthContextValue = {
  status: AuthStatus
  session: Session | null
  refresh: (opts?: { silent?: boolean }) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider ({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<Session | null>(null)

  // prevents out-of-order refresh calls from stomping newer state
  const refreshIdRef = useRef(0)

  const refresh = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false
    const myId = ++refreshIdRef.current

    if (!silent) setStatus('loading')

    try {
      // IMPORTANT: fetchSession should use apiFetch(), which now auto-refreshes on 401.
      // So if the access token is expired but refresh is valid, this should still succeed.
      const s = await fetchSession()

      // ignore stale refresh responses
      if (myId !== refreshIdRef.current) return

      setSession(s)
      setStatus('authed')
    } catch (err: any) {
      if (myId !== refreshIdRef.current) return

      // If apiFetch auto-refresh failed, session endpoint will still end up 401.
      // Treat that as a real guest state.
      if (err?.status === 401) {
        setSession(null)
        setStatus('guest')
        return
      }

      // unexpected errors: treat as guest, but don't get stuck on loading
      console.error(err)
      setSession(null)
      setStatus('guest')
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } finally {
      // even if API fails, clear client state
      refreshIdRef.current++ // invalidate any in-flight refresh
      setSession(null)
      setStatus('guest')
    }
  }, [])

  useEffect(() => {
    // On first mount, do a normal (non-silent) refresh.
    refresh({ silent: false })
  }, [refresh])

  const value = useMemo(() => ({
    status,
    session,
    refresh,
    logout
  }), [status, session, refresh, logout])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth () {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
