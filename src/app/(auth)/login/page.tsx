'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

const API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_API_BASE_URL

const Page = () => {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!API_BASE_URL) {
      setError('Missing NEXT_PUBLIC_POLYGNOMIC_API_BASE_URL')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      })

      if (!res.ok) {
        const msg = await res.text().catch(() => '')
        throw new Error(msg || `Login failed (${res.status})`)
      }

      const next = searchParams.get('next') ?? '/app'
      router.replace(next)
      router.refresh()
    } catch (err: any) {
      setError(err?.message ?? 'Login failed')
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 360, margin: '10vh auto', padding: 16 }}>
      <h1>Login</h1>

      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 10 }}>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>Email</span>
          <input type='email' value={email} onChange={e => setEmail(e.target.value)} autoComplete='email' required/>
        </label>

        <label style={{ display: 'grid', gap: 6 }}>
          <span>Password</span>
          <input type='password' value={password} onChange={e => setPassword(e.target.value)} autoComplete='current-password' required />
        </label>
        <button type='submit' disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}

export default Page
