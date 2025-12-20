'use client'

import { logout as apiLogout, fetchSession } from '@/lib/auth/session'
import type { Session } from '@/lib/auth/types'
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

type AuthStatus = 'loading' | 'authed' | 'guest'

type AuthContextValue = {
  status: AuthStatus
  session: Session | null
  refresh: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider ( { children }: { children: React.ReactNode } ) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<Session | null>(null)

  const refresh = useCallback(async () => {
    setStatus('loading')
    try {
      const s = await fetchSession()
      setSession(s)
      setStatus('authed')
    } catch (err: any) {
      if (err?.status === 401) {
        setSession(null)
        setStatus('guest')
        return
      }
      // treat unexpected errors as guest but log them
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
      setSession(null)
      setStatus('guest')
    }
  }, [])

  useEffect(() => {
    refresh()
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
