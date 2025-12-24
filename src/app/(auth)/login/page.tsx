'use client'

import { apiFetch } from '@/lib/api/api'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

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
    setLoading(true)

    try {
      await apiFetch<null>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      })

      router.replace('/thread/new')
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
          <input
            type='email'
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete='email'
            required
            disabled={loading}
          />
        </label>

        <label style={{ display: 'grid', gap: 6 }}>
          <span>Password</span>
          <input
            type='password'
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete='current-password'
            required
            disabled={loading}
          />
        </label>

        <button type='submit' disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        {error && <div>{error}</div>}
      </form>
      <div>Don't have an account? <Link href="/signup">Sign up</Link></div>
    </div>
  )
}

export default Page
